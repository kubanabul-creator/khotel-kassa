#!/usr/bin/env python3
"""Загрузка кассы K Hotel: Google-таблица смен -> Supabase.

Разбирает листы смен так же, как site/js/calcs.js ожидает (логика взята из dashboard/parse.js),
и записывает их в Supabase через upsert. Строки, которых больше нет в таблице, удаляются из базы,
поэтому повторный запуск не создаёт дублей и не оставляет старых цифр.

Переменные окружения (или файл .env в корне репозитория):
  SUPABASE_URL          адрес проекта, https://xxxx.supabase.co
  SUPABASE_SERVICE_KEY  service role key (секрет, только для этого скрипта)
  GOOGLE_SA_JSON        путь к JSON-файлу сервисного аккаунта Google
  KASSA_FOLDER_ID       папка Google Drive с таблицами кассы: все таблицы в ней и в подпапках
                        находятся сами (нужен Drive API и доступ «Читатель» к папке)
  KASSA_SHEET_ID        id таблиц вне папки, через запятую (по умолчанию «Касса декабрь»)
  KASSA_FROM            с какой даты брать смены, ГГГГ-ММ-ДД (по умолчанию 2026-02-01:
                        до этого листы были в другом формате)

Если одна и та же смена есть в нескольких таблицах, берётся та таблица,
в которой больше всего смен этого месяца (то есть таблица этого месяца).

Запуск:  python3 loader/kassa_loader.py            загрузить в Supabase
         python3 loader/kassa_loader.py --dry-run  только разобрать и показать итоги
"""
import argparse
import json
import math
import os
import re
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SHEET_ID = "1kt961g7Tu-p6pcuTUjy56SWOJBd_p4MFUTXpFqFLpPI"
DEFAULT_FROM = "2026-02-01"
# Название листа после приведения к единому виду: «01.12.2026 А»
TITLE_RE = re.compile(r"^\s*(\d{2})\.(\d{2})\.(\d{4})\s+(\S+)\s*$")
# Как листы называют на самом деле: «01.12.2026 А», « 01.10.26 B», «01/03/26 A»
SRC_TITLE_RE = re.compile(r"^\s*(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\s*(\S+)\s*$")
LAT = {"A": "А", "B": "В", "a": "а", "e": "е", "o": "о", "c": "с", "p": "р", "x": "х"}
# Пометки безнала в примечании к строке
CASHLESS_RE = re.compile(r"\bqr\b|кюар|кьюар|куар|optima|оптима|карт|card|терминал|mbank|мбанк|бакай|bakai")
NOT_COST = ("Размен валюты", "Сдача гостю", "Инкассация")
# Наличная валюта: код, приставка полей в таблице shifts, колонки листа (приход и остаток, расход)
FX = (("USD", "usd", 3, 9), ("EUR", "eur", 4, 10), ("RUB", "rub", 5, 11))


# ---------- настройки ----------

def load_env():
    path = os.path.join(ROOT, ".env")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def need(name):
    v = os.environ.get(name, "").strip()
    if not v:
        sys.exit("Не задана переменная %s (впишите её в .env)" % name)
    return v


# ---------- чтение Google-таблицы ----------

FOLDER = "application/vnd.google-apps.folder"
SHEET = "application/vnd.google-apps.spreadsheet"


def google_session(sa_path, drive):
    from google.oauth2 import service_account
    from google.auth.transport.requests import AuthorizedSession

    if not os.path.exists(sa_path):
        sys.exit("Файл сервисного аккаунта не найден: %s" % sa_path)
    scopes = ["https://www.googleapis.com/auth/spreadsheets.readonly"]
    if drive:
        scopes.append("https://www.googleapis.com/auth/drive.readonly")
    creds = service_account.Credentials.from_service_account_file(sa_path, scopes=scopes)
    return AuthorizedSession(creds)


def _get(s, url, params, what):
    r = s.get(url, params=params, timeout=120)
    if r.status_code != 200:
        sys.exit("Google ответил %s при «%s»: %s" % (r.status_code, what, r.text[:300]))
    return r.json()


def drive_list(s, q):
    out, token = [], None
    while True:
        p = {"q": q, "fields": "nextPageToken,files(id,name,mimeType,modifiedTime)", "pageSize": 1000,
             "supportsAllDrives": "true", "includeItemsFromAllDrives": "true"}
        if token:
            p["pageToken"] = token
        j = _get(s, "https://www.googleapis.com/drive/v3/files", p, "список файлов в папке")
        out.extend(j.get("files", []))
        token = j.get("nextPageToken")
        if not token:
            return out


def find_files(s, folder_id, extra_ids, since):
    """Таблицы кассы: все таблицы в папке и подпапках, изменённые после since, плюс таблицы по id."""
    files = {}
    if folder_id:
        todo, seen = [folder_id], set()
        while todo:
            fid = todo.pop()
            if fid in seen:
                continue
            seen.add(fid)
            for f in drive_list(s, "'%s' in parents and trashed=false" % fid):
                if f["mimeType"] == FOLDER:
                    todo.append(f["id"])
                elif f["mimeType"] == SHEET and f["modifiedTime"][:10] >= since:
                    files[f["id"]] = f
    for fid in extra_ids:
        if fid not in files:
            files[fid] = _get(s, "https://www.googleapis.com/drive/v3/files/%s" % fid,
                              {"fields": "id,name,mimeType,modifiedTime", "supportsAllDrives": "true"},
                              "сведения о таблице %s" % fid)
    return [f for f in files.values() if not re.match(r"(?i)\s*(copy of|копия)", f.get("name", ""))]


def canon_title(title):
    """« 01.10.26 B» -> ('01.10.2026 В', '2026-10-01'); не дата смены -> None."""
    m = SRC_TITLE_RE.match(title)
    if not m:
        return None
    d, mo, y, letter = m.groups()
    if len(y) == 2:
        y = "20" + y
    try:
        iso = date(int(y), int(mo), int(d)).isoformat()
    except ValueError:
        return None
    return "%02d.%02d.%s %s" % (int(d), int(mo), y, cyr(letter).upper()), iso


def pick_sheets(books, since, until):
    """books: [(сведения о файле, ответ Sheets API)]. Одна смена -> один лист, из таблицы её месяца."""
    best, used = {}, Counter()
    for meta, api in books:
        found = []
        for sh in api.get("sheets", []):
            c = canon_title(sh["properties"]["title"])
            if c and since <= c[1] <= until:
                found.append((c, sh))
        months = Counter(c[1][:7] for c, _ in found)
        for (key, iso), sh in found:
            rank = (months[iso[:7]], meta.get("modifiedTime", ""))
            if key not in best or rank > best[key][0]:
                best[key] = (rank, sh, meta.get("name", meta.get("id")))
    sheets = []
    for key, (_, sh, name) in best.items():
        sh = dict(sh)
        sh["properties"] = dict(sh["properties"], title=key)
        sheets.append(sh)
        used[name] += 1
    return {"sheets": sheets}, used


def fetch_all(sa_path, folder_id, extra_ids, since):
    s = google_session(sa_path, drive=bool(folder_id))
    if folder_id:
        files = find_files(s, folder_id, extra_ids, since)
    else:
        files = [{"id": i, "name": i} for i in extra_ids]
    books = []
    for f in files:
        api = _get(s, "https://sheets.googleapis.com/v4/spreadsheets/%s" % f["id"], {
            "includeGridData": "true",
            "fields": "sheets(properties(title),data(rowData(values(effectiveValue))))",
        }, "чтение таблицы «%s»" % f.get("name", f["id"]))
        books.append((f, api))
    return books


def cells_of(sheet):
    """{(row, col): value} с нумерацией с 1, как в parse.js."""
    cells = {}
    data = sheet.get("data") or [{}]
    for ri, row in enumerate(data[0].get("rowData") or []):
        for ci, v in enumerate(row.get("values") or []):
            ev = v.get("effectiveValue")
            if not ev:
                continue
            if "numberValue" in ev:
                val = ev["numberValue"]
            elif "stringValue" in ev:
                val = ev["stringValue"]
            elif "boolValue" in ev:
                val = str(ev["boolValue"]).lower()
            else:
                continue
            cells[(ri + 1, ci + 1)] = val
    return cells


# ---------- разбор (как в parse.js) ----------

def cyr(s):
    return "".join(LAT.get(ch, ch) for ch in s)


def num(v):
    if v is None or v == "":
        return 0.0
    if isinstance(v, (int, float)):
        return float(v)
    try:
        n = float(re.sub(r"[\s ]", "", str(v)).replace(",", "."))
        return n if math.isfinite(n) else 0.0
    except ValueError:
        return 0.0


def room(v):
    if v is None:
        return ""
    if isinstance(v, (int, float)):
        if float(v).is_integer():
            # Как String(number) в JavaScript: «201205206211213000000», а от 1e21 — «2.01205211212213e+29»
            if abs(v) >= 1e21:
                return repr(float(v))
            from decimal import Decimal
            return format(Decimal(repr(float(v))), "f").split(".")[0]
        a, b = ("%.3f" % v).split(".")
        return a + ", " + b
    return re.sub(r"\s+", " ", str(v)).strip().replace(".", ", ")


def income_type(t, foreign=False):
    if "размен" in t or ("обмен" in t and foreign): return "Размен валюты"
    if "трансфер" in t: return "Трансфер"
    if "поздн" in t: return "Поздний выезд"
    if "штраф" in t: return "Штраф"
    if "мини" in t or "mini" in t or "mını" in t: return "Мини-бар"
    if "предоплат" in t: return "Предоплата"
    return "Проживание"


def channel(t):
    if "дир" in t: return "Директор QR"
    if "оптима" in t or "optima" in t: return "Оптима"
    # KICB пишут и по-русски: «кисб», «кицб»; латиницей бывает и «kisb»
    if re.search(r"kicb|kisb|кисб|кицб", t): return "KICB"
    if "бакай" in t or "bakai" in t: return "Бакай"
    if re.search(r"мбанк|м-банк|mbank|m-bank", t): return "MBank"
    if "ккб" in t or "kkb" in t: return "ККБ"
    if "dingo" in t: return "Dingo"
    return "Не указан"


def pay_of(t):
    if re.search(r"qr|кюар|кьюар|куар|дир", t): return "QR"
    if re.search(r"card|карт", t): return "Карта"
    return "Не указано"


def expense_type(t, fx):
    # Инкассация — наличные сдают владельцу, это не расход отеля
    # пишут и «инкассация», и «инкасация», и «инкасссация»
    if "инкас" in t: return "Инкассация"
    if "размен" in t or ("обмен" in t and fx): return "Размен валюты"
    if "сдача" in t or fx: return "Сдача гостю"
    if "закуп" in t: return "Закуп"
    if "аванс" in t or "эже" in t: return "Авансы и выдачи"
    if "трансфер" in t: return "Трансфер"
    if "вода" in t: return "Вода"
    return "Хозрасходы"


def person(v):
    if v is None or v == "":
        return ""
    s = cyr(re.sub(r"^\s*R\s*:\s*", "", str(v)).strip())
    return "Жанара" if s.lower().startswith("zh") else s


def js_round(v):
    return math.floor(v + 0.5)


def fmt(v):
    r = js_round(v)
    s = "{:,}".format(abs(int(r))).replace(",", " ")
    return ("-" if r < 0 else "") + s


def r2(v):
    return js_round(v * 100) / 100


def text(v):
    return "" if v is None else str(v)


def end_row(cells):
    max_row = max([r for r, _ in cells] or [0])
    r = 7
    while r <= max_row and text(cells.get((r, 1))).strip().upper() != "ОСТАТОК В КАССЕ":
        r += 1
    return r


def closing(cells, stop):
    """Где на листе записан остаток: (строка сумм, колонка USD, строка «Сдал(а)»).

    До 18.12.2026 суммы стояли строкой ниже надписи об остатке (сомы в B, доллары в D), с 18.12.2026 В —
    в самой строке с надписью (сомы в B, доллары в C). На листе 18.12.2026 А строка старая, а доллары уже в C:
    поэтому колонка долларов берётся по подписи «USD», а если подписи нет — это C.
    """
    label = lambda r: text(cells.get((r, 1))).strip().lower()
    row = stop if label(stop + 1).startswith("сдал") else stop + 1
    head = [c for c in range(2, 6) if text(cells.get((stop, c))).strip().upper() == "USD"]
    return row, (head[0] if head and row != stop else 3), row + 1


def fx_notes(cur, rec, calc, has_place, took):
    """Замечания по одной валюте: остаток против расчёта и против того, что приняла следующая смена.

    has_place — на листе есть куда вписать остаток; took — сколько приняла следующая смена (None — её ещё нет).
    """
    same = lambda a, b: abs(a - b) <= 0.5
    out = []
    if rec is None and calc < 0:
        return ["Остаток %s в минусе: по расчёту %s, выдали больше, чем было в кассе" % (cur, fmt(calc))]
    if rec is None:
        if calc and has_place:
            out.append("Остаток %s не записан (по расчёту %s)" % (cur, fmt(calc)))
        rec = calc
    elif not same(rec, calc):
        out.append("Остаток %s %s, по расчёту %s" % (cur, fmt(rec), fmt(calc)))
        if took is not None and same(took, calc):
            return out  # приняли ровно по расчёту: ошибка только в записи остатка, при передаче ничего не пропало
    if took is not None and not same(took, rec):
        out.append("Следующая смена приняла %s %s вместо %s" % (fmt(took), cur, fmt(rec)))
    return out


def parse(api):
    sheets = []
    for sh in api.get("sheets", []):
        title = sh["properties"]["title"]
        m = TITLE_RE.match(title)
        if not m:
            continue
        d, mo, y, letter = m.groups()
        sheets.append({"title": title, "cells": cells_of(sh), "date": "%s-%s-%s" % (y, mo, d),
                       "day": "%s.%s" % (d, mo), "shift": cyr(letter).upper()})
    sheets.sort(key=lambda s: (s["date"], s["shift"]))

    ops, shifts = [], []
    for s in sheets:
        g = lambda r, c, cells=s["cells"]: cells.get((r, c))
        usd_rate = num(g(3, 2)) or 87.5
        eur_rate = num(g(3, 4))
        # Рубль 1:1: так стоит в таблице, а в апреле 2026 в клетку курса рубля вписан курс доллара
        rates = {"USD": usd_rate, "EUR": eur_rate, "RUB": 1}
        stop = end_row(s["cells"])
        mine, row_notes = [], []
        for r in range(7, stop):
            item = room(g(r, 1))
            note = text(g(r, 12)).strip()
            t = (item + " " + note).lower()
            kgs, usd, eur, rub, card, ret, exp = [num(g(r, c)) for c in range(2, 9)]

            def add(part, **o):
                mine.append(dict(id="%s|%d|%s" % (s["title"], r, part), sheet=s["title"], row_no=r, part=part,
                                 date=s["date"], day=s["day"], shift=s["shift"], item=item or note, note=note,
                                 channel=o.pop("channel", None), pay=o.pop("pay", None), **o))

            cash_in = dict(kind="Приход", method="Наличные", channel="Касса", category=income_type(t))
            cash_out = dict(kind="Расход", method="Наличные", channel="Касса")
            # Одна оплата, записанная дважды: и наличными, и картой/QR
            label = "строка %d%s" % (r, " (%s)" % item if item else "")
            if kgs and card and abs(kgs - card) < 0.5:
                row_notes.append("%s: %s сом записано и наличными, и картой/QR, похоже, одна оплата записана дважды"
                                 % (label.capitalize(), fmt(kgs)))
            elif kgs and not card and CASHLESS_RE.search(note.lower()):
                row_notes.append("%s: %s сом в колонке наличных, а в примечании «%s», проверьте колонку"
                                 % (label.capitalize(), fmt(kgs), note))
            if kgs:
                add("kgs", currency="KGS", amount=kgs, amount_kgs=kgs, **cash_in)
            for cur, part, col, _ in FX:
                v = num(g(r, col))
                if v:
                    add(part, currency=cur, amount=v, amount_kgs=r2(v * rates[cur]),
                        **dict(cash_in, category=income_type(t, True)))
            if card:
                add("card", kind="Приход", method="Карта/QR", channel=channel(t), pay=pay_of(t),
                    category=income_type(t), currency="KGS", amount=card, amount_kgs=card)
            if ret:
                add("ret", category="Возврат гостю", currency="KGS", amount=ret, amount_kgs=ret, **cash_out)
            if exp:
                add("exp", category=expense_type(t, usd > 0 or eur > 0 or rub > 0), currency="KGS",
                    amount=exp, amount_kgs=exp, **cash_out)
            for cur, part, _, col in FX:
                v = num(g(r, col))
                if v:
                    add("exp" + part, category=expense_type(t, False), currency=cur, amount=v,
                        amount_kgs=r2(v * rates[cur]), **cash_out)
        ops.extend(mine)

        def ssum(pred):
            return sum(x["amount"] for x in mine if pred(x))

        rec_row, usd_col, handed_row = closing(s["cells"], stop)

        def rec(c):
            v = g(rec_row, c)
            return None if v is None or v == "" else num(v)

        # Валюта по каждой смене: приняли, пришло, выдали, по расчёту, записано
        money = {}
        for cur, pre, col, _ in FX:
            # До 18.12.2026 места для остатка в евро и рублях на листе не было
            rec_col = usd_col if cur == "USD" else col if rec_row == stop else None
            begin = num(g(6, col))
            got = ssum(lambda x: x["kind"] == "Приход" and x["currency"] == cur)
            gone = ssum(lambda x: x["kind"] == "Расход" and x["currency"] == cur)
            money.update({"start_" + pre: begin, pre + "_in": got, pre + "_out": gone, "calc_" + pre: begin + got - gone,
                          "rec_" + pre: rec(rec_col) if rec_col else None})

        start_kgs = num(g(6, 2))
        cash_in_v = ssum(lambda x: x["kind"] == "Приход" and x["method"] == "Наличные" and x["currency"] == "KGS")
        cash_out_v = ssum(lambda x: x["kind"] == "Расход" and x["currency"] == "KGS")
        shifts.append(dict(
            sheet=s["title"], key=s["day"] + " " + s["shift"], date=s["date"], day=s["day"], shift=s["shift"],
            usd_rate=usd_rate, eur_rate=eur_rate,
            start_kgs=start_kgs, cash_in=cash_in_v, cash_out=cash_out_v, calc_kgs=start_kgs + cash_in_v - cash_out_v,
            rec_kgs=rec(2), card=ssum(lambda x: x["method"] == "Карта/QR"), rec_card=rec(6),
            handed_by=person(g(handed_row, 2)), taken_by=person(g(handed_row + 1, 2)), row_notes=row_notes,
            fx_place=rec_row == stop, **money))

    for i, s in enumerate(shifts):
        notes = []
        if s["rec_kgs"] is None:
            notes.append("Остаток KGS не записан (по расчёту %s)" % fmt(s["calc_kgs"]))
        elif abs(s["rec_kgs"] - s["calc_kgs"]) > 0.5:
            notes.append("Остаток KGS %s, по расчёту %s" % (fmt(s["rec_kgs"]), fmt(s["calc_kgs"])))
        fx_place = s.pop("fx_place")
        for cur, pre, _, _ in FX:
            notes.extend(fx_notes(cur, s["rec_" + pre], s["calc_" + pre], cur == "USD" or fx_place,
                                  shifts[i + 1]["start_" + pre] if i + 1 < len(shifts) else None))
        if s["rec_card"] is not None and abs(s["rec_card"] - s["card"]) > 0.5:
            notes.append("Итог карт %s, по строкам %s" % (fmt(s["rec_card"]), fmt(s["card"])))
        if i + 1 < len(shifts):
            n = shifts[i + 1]
            close = s["rec_kgs"] if s["rec_kgs"] is not None else s["calc_kgs"]
            if abs(n["start_kgs"] - close) > 0.5:
                notes.append("Следующая смена приняла %s KGS вместо %s" % (fmt(n["start_kgs"]), fmt(close)))
        if not s["taken_by"]:
            notes.append("Смена не принята (нет «Принял»)")
        notes.extend(s.pop("row_notes"))
        s["diff_kgs"] = None if s["rec_kgs"] is None else r2(s["rec_kgs"] - s["calc_kgs"])
        s["status"] = "Есть замечания" if notes else "Сходится"
        s["notes"] = "; ".join(notes)

    for i, o in enumerate(ops):
        o["n"] = i + 1

    handovers = []
    for o in ops:
        if o["kind"] == "Расход" and o["category"] == "Инкассация":
            handovers.append(dict(id=o["id"], sheet=o["sheet"], date=o["date"], shift=o["shift"],
                                  amount=o["amount"], currency=o["currency"], note=o["note"] or o["item"]))
    return shifts, ops, handovers


# ---------- запись в Supabase ----------

class Supa:
    def __init__(self, url, key):
        import requests
        self.base = url.rstrip("/") + "/rest/v1/"
        self.s = requests.Session()
        self.s.headers.update({"apikey": key, "Content-Type": "application/json"})
        if key.startswith("eyJ"):  # старый формат ключа (JWT) нужно передавать и в Authorization
            self.s.headers["Authorization"] = "Bearer " + key

    def _check(self, r, what):
        if r.status_code >= 300:
            sys.exit("Supabase: ошибка при «%s»: %s %s" % (what, r.status_code, r.text[:300]))
        return r

    def upsert(self, table, rows, key):
        for i in range(0, len(rows), 500):
            chunk = rows[i:i + 500]
            r = self.s.post(self.base + table, params={"on_conflict": key}, data=json.dumps(chunk),
                            headers={"Prefer": "resolution=merge-duplicates,return=minimal"}, timeout=60)
            self._check(r, "запись в " + table)

    def ids(self, table, col):
        out, step = [], 1000
        while True:
            r = self.s.get(self.base + table, params={"select": col, "order": col},
                           headers={"Range": "%d-%d" % (len(out), len(out) + step - 1)}, timeout=60)
            self._check(r, "чтение " + table)
            part = r.json()
            out.extend(x[col] for x in part)
            if len(part) < step:
                return out

    def delete_in(self, table, col, values):
        for i in range(0, len(values), 100):
            chunk = values[i:i + 100]
            quoted = ",".join('"%s"' % v.replace("\\", "\\\\").replace('"', '\\"') for v in chunk)
            r = self.s.delete(self.base + table, params={col: "in.(%s)" % quoted},
                              headers={"Prefer": "return=minimal"}, timeout=60)
            self._check(r, "удаление из " + table)

    def insert_one(self, table, row):
        r = self.s.post(self.base + table, data=json.dumps(row), headers={"Prefer": "return=representation"}, timeout=60)
        return self._check(r, "запись в " + table).json()[0]

    def patch(self, table, match, row):
        r = self.s.patch(self.base + table, params=match, data=json.dumps(row),
                         headers={"Prefer": "return=minimal"}, timeout=60)
        self._check(r, "обновление " + table)


def summary(shifts, ops):
    dates = sorted({s["date"] for s in shifts})
    inc = sum(o["amount_kgs"] for o in ops if o["kind"] == "Приход" and o["currency"] == "KGS" and o["category"] != "Размен валюты")
    exp = sum(o["amount_kgs"] for o in ops if o["kind"] == "Расход" and o["currency"] == "KGS" and o["category"] not in NOT_COST)
    return ("Листов смен: %d (%s – %s), операций: %d. Поступления: %s сом, расходы из кассы: %s сом."
            % (len(shifts), dates[0] if dates else "—", dates[-1] if dates else "—", len(ops), fmt(inc), fmt(exp)))


def main():
    ap = argparse.ArgumentParser(description="Загрузка кассы K Hotel из Google-таблицы в Supabase")
    ap.add_argument("--dry-run", action="store_true", help="только разобрать таблицу, в Supabase ничего не писать")
    ap.add_argument("--from-json", help="разобрать сохранённый ответ Google API вместо запроса (для проверки)")
    ap.add_argument("--tabel-import", action="store_true",
                    help="ПЕРЕЗАПИСАТЬ табель на сайте данными из Google-таблицы «ТАБЕЛЬ» (правки на сайте пропадут)")
    ap.add_argument("--staff-import", action="store_true",
                    help="ЗАМЕНИТЬ штатное расписание на сайте данными из Google-таблицы «ЗП» (правки на сайте пропадут)")
    ap.add_argument("--dump", help="сохранить ответы Google API в этот файл (для проверки, НЕ в папку репозитория)")
    args = ap.parse_args()
    load_env()

    since = os.environ.get("KASSA_FROM", "").strip() or DEFAULT_FROM
    until = (date.today() + timedelta(days=1)).isoformat()
    sa = None
    if args.from_json:
        with open(args.from_json, encoding="utf-8") as fh:
            raw = json.load(fh)
        books = raw if isinstance(raw, list) else [({"name": args.from_json}, raw)]
    else:
        sa = need("GOOGLE_SA_JSON")
        if not os.path.isabs(sa):
            sa = os.path.join(ROOT, sa)
        ids = [x.strip() for x in (os.environ.get("KASSA_SHEET_ID") or DEFAULT_SHEET_ID).split(",") if x.strip()]
        books = fetch_all(sa, os.environ.get("KASSA_FOLDER_ID", "").strip(), ids, since)
        if args.dump:
            with open(args.dump, "w", encoding="utf-8") as fh:
                json.dump(books, fh, ensure_ascii=False)

    api, used = pick_sheets(books, since, until)
    shifts, ops, handovers = parse(api)
    print("Таблиц прочитано: %d. Смены взяты из: %s." % (len(books), ", ".join(
        "«%s» (%d)" % (n, c) for n, c in sorted(used.items(), key=lambda x: -x[1])) or "—"))
    print(summary(shifts, ops))
    if args.dry_run:
        return

    db = Supa(need("SUPABASE_URL"), need("SUPABASE_SERVICE_KEY"))
    run = db.insert_one("load_runs", {"status": "running"})
    now = datetime.now(timezone.utc).isoformat()
    for rows in (shifts, ops, handovers):
        for x in rows:
            x["loaded_at"] = now

    db.upsert("shifts", shifts, "sheet")
    db.upsert("operations", ops, "id")
    db.upsert("cash_handovers", handovers, "id")

    keep_h, keep_o, keep_s = {h["id"] for h in handovers}, {o["id"] for o in ops}, {s["sheet"] for s in shifts}
    stale_h = [x for x in db.ids("cash_handovers", "id") if x not in keep_h]
    stale_o = [x for x in db.ids("operations", "id") if x not in keep_o]
    stale_s = [x for x in db.ids("shifts", "sheet") if x not in keep_s]
    db.delete_in("cash_handovers", "id", stale_h)
    db.delete_in("operations", "id", stale_o)
    db.delete_in("shifts", "sheet", stale_s)

    db.patch("load_runs", {"id": "eq.%d" % run["id"]}, {
        "status": "ok", "finished_at": datetime.now(timezone.utc).isoformat(),
        "sheets": len(shifts), "operations": len(ops),
        "message": "удалено устаревших строк: %d" % (len(stale_h) + len(stale_o) + len(stale_s))})
    print("Записано в Supabase. Удалено устаревших строк: %d." % (len(stale_h) + len(stale_o) + len(stale_s)))

    if sa:
        load_rooms(db, sa, now)
        # Табель с 09.12.2026 ведётся на сайте; из Google-таблицы — только разовый перенос флагом --tabel-import
        if args.tabel_import:
            load_tabel(db, sa, now)
        load_hr(db, sa, now, args.staff_import)
        load_buh(db, sa, now)
        load_mail(db, sa, now)
    # итог шага виден в load_runs.message: строки табеля ради отметки времени каждый час не переписываются
    note = load_concierge_tabel(db, now)
    if note:
        db.patch("load_runs", {"id": "eq.%d" % run["id"]}, {
            "message": "удалено устаревших строк: %d; %s" % (len(stale_h) + len(stale_o) + len(stale_s), note)})


def load_concierge_tabel(db, now, today=None):
    """Табель из «ИИ-консьержа» (каждый час). Без TABEL_KEY в .env шаг пропускается. Ошибка здесь не мешает загрузке кассы."""
    key = os.environ.get("TABEL_KEY", "").strip()
    if not key:
        return
    import requests
    import concierge_tabel as ct
    url = os.environ.get("TABEL_URL", "").strip() or ct.DEFAULT_URL
    try:
        s = requests.Session()
        got, parsed = [], []
        for m in ct.months(today, os.environ.get("TABEL_FROM", "").strip() or None):
            try:
                parsed += ct.parse(ct.fetch(s, url, key, m))
                got.append(m)
            except Exception as e:  # noqa: BLE001  один месяц не ответил — остальные всё равно обновляем, его строки не трогаем
                print("Табель из консьержа, %s: %s" % (m, e), file=sys.stderr)
        if not got:
            return "табель из консьержа: ошибка (консьерж не ответил)"
        r = db.s.get(db.base + "timesheet", params={"select": "id,month," + ",".join(ct.FIELDS), "id": "like.*%s*" % ct.MARK,
                                                    "month": "in.(%s)" % ",".join(got)}, timeout=60)
        db._check(r, "чтение табеля консьержа")
        write, drop, empty = ct.plan(parsed, r.json(), set(got))
        for x in write:
            x["loaded_at"] = now
        db.upsert("timesheet", write, "id")
        db.delete_in("timesheet", "id", drop)
        msg = "табель из консьержа: месяцев %d, строк %d, изменено %d, убрано %d" % (len(got), len(parsed), len(write), len(drop))
        if empty:
            msg += "; пустой ответ за %s, прежние строки оставлены" % ", ".join(empty)
        print(msg[0].upper() + msg[1:] + ".")
        return msg
    except (Exception, SystemExit) as e:  # noqa: BLE001  Supa при ошибке зовёт sys.exit: касса уже записана, падать незачем
        print("Табель из консьержа загрузить не удалось: %s" % e, file=sys.stderr)
        return "табель из консьержа: ошибка (%s)" % str(e)[:120]


def load_buh(db, sa, now):
    """Таблица бухгалтера «Расходы и Доходы» (каждый час). Ошибка здесь не мешает загрузке кассы."""
    import buh
    sid = os.environ.get("BUH_SHEET_ID", "").strip() or buh.DEFAULT_BUH_ID
    try:
        rows = buh.parse(buh.fetch(google_session(sa, False), sid))
        for x in rows:
            x["loaded_at"] = now
        db.upsert("buh_ops", rows, "id")
        keep = {x["id"] for x in rows}
        stale = [x for x in db.ids("buh_ops", "id") if x not in keep]
        db.delete_in("buh_ops", "id", stale)
        print("Бухгалтерия: расходов %d, поступлений %d, удалено устаревших %d." % (
            sum(x["kind"] == "out" for x in rows), sum(x["kind"] == "in" for x in rows), len(stale)))
    except Exception as e:  # noqa: BLE001
        print("Таблицу бухгалтера загрузить не удалось: %s" % e, file=sys.stderr)


def load_mail(db, sa, now):
    """Почта отеля (только если задан MAIL_SHEET_ID). Ошибка здесь не мешает загрузке кассы."""
    sid = os.environ.get("MAIL_SHEET_ID", "").strip()
    if not sid:
        return
    import hotelmail
    try:
        rows = hotelmail.parse(hotelmail.fetch(google_session(sa, False), sid))
        if not any(x["kind"] == "meta" for x in rows):
            raise ValueError("в листе digest нет строки meta: скрипт в почте ещё не запускался")
        for x in rows:
            x["loaded_at"] = now
        db.upsert("mail_digest", rows, "id")
        keep = {x["id"] for x in rows}
        stale = [x for x in db.ids("mail_digest", "id") if x not in keep]
        db.delete_in("mail_digest", "id", stale)
        print("Почта отеля: ждут ответа %d, подозрительных %d, удалено устаревших %d." % (
            sum(x["kind"] == "wait" and x["data"].get("status") == "ждёт ответа" for x in rows),
            sum(x["kind"] == "sus" for x in rows), len(stale)))
    except Exception as e:  # noqa: BLE001
        print("Почту отеля загрузить не удалось: %s" % e, file=sys.stderr)


def load_hr(db, sa, now, staff_import=False):
    """Зарплатные ведомости (каждый час) и, по флагу, разовый перенос штатного расписания."""
    import hr
    sid = os.environ.get("HR_SHEET_ID", "").strip() or hr.DEFAULT_HR_ID
    try:
        books = hr.fetch(google_session(sa, False), sid)
        staff, when = hr.parse_staff(books)
        rows = hr.parse_payroll(books, when)
        for x in rows:
            x["loaded_at"] = now
        db.upsert("payroll", rows, "id")
        keep = {x["id"] for x in rows}
        stale = [x for x in db.ids("payroll", "id") if x not in keep]
        db.delete_in("payroll", "id", stale)
        print("Ведомости ЗП: месяцев %d, строк %d, удалено устаревших %d." % (len({x["month"] for x in rows}), len(rows), len(stale)))
        if staff_import:
            old = db.ids("staff", "id")
            db.delete_in("staff", "id", old)
            for x in staff:
                db.insert_one("staff", x)
            print("Штатное расписание перенесено: %d строк (на %s), старых удалено %d." % (len(staff), when, len(old)))
    except Exception as e:  # noqa: BLE001
        print("Ведомости ЗП загрузить не удалось: %s" % e, file=sys.stderr)


def load_tabel(db, sa, now):
    """Табель сотрудников. Ошибка здесь не мешает загрузке кассы."""
    import tabel
    sid = os.environ.get("TABEL_ID", "").strip() or tabel.DEFAULT_TABEL_ID
    year = int(os.environ.get("TABEL_START_YEAR", "").strip() or tabel.DEFAULT_START_YEAR)
    try:
        rows = tabel.parse(tabel.fetch(google_session(sa, False), sid), year)
        for x in rows:
            x["loaded_at"] = now
        db.upsert("timesheet", rows, "id")
        keep = {x["id"] for x in rows}
        stale = [x for x in db.ids("timesheet", "id") if x not in keep]
        db.delete_in("timesheet", "id", stale)
        print("Табель: месяцев %d, строк %d, удалено устаревших %d." % (
            len({x["month"] for x in rows}), len(rows), len(stale)))
    except Exception as e:  # noqa: BLE001
        print("Табель загрузить не удалось: %s" % e, file=sys.stderr)


def load_rooms(db, sa, now):
    """Ежедневная сводка по номерам. Ошибка здесь не мешает загрузке кассы."""
    import rooms
    sid = os.environ.get("KASSA_SUMMARY_ID", "").strip() or rooms.DEFAULT_SUMMARY_ID
    try:
        rows = rooms.parse(rooms.fetch(google_session(sa, False), sid))
        for x in rows:
            x["loaded_at"] = now
        db.upsert("rooms_daily", rows, "id")
        keep = {x["id"] for x in rows}
        stale = [x for x in db.ids("rooms_daily", "id") if x not in keep]
        db.delete_in("rooms_daily", "id", stale)
        print("Сводка по номерам: дней %d, строк %d, удалено устаревших %d." % (
            len({x["date"] for x in rows}), len(rows), len(stale)))
    except Exception as e:  # noqa: BLE001
        print("Сводку по номерам загрузить не удалось: %s" % e, file=sys.stderr)


if __name__ == "__main__":
    main()
