"""Google-таблица бухгалтера «Расходы и Доходы».

Лист «Расходы»: три блока по 6 колонок рядом (A–F, G–L, M–R):
Дата | Сумма | Контрагент | Назначение | Источник | Примечания.
Обычно блок 1 — расходы учредителя и банков, блок 2 — касса ресепшена, блок 3 — сейф бухгалтера,
но источник берётся из колонки «Источник» каждой строки.
Дата бывает «04.11.2026», «18.10.26», «9.12.26», словом («ноябрь») или пустой — тогда берётся дата строки выше,
а в примечание попадает пометка.

Лист «Доходы»: Дата | Наличка (сом) | USD | RUB | Оптима | Бакай | ККБ | КИСБ | мбанк …; строка «ИТОГО»
сохраняется отдельно (kind = total), чтобы сайт сверил её с суммой по дням.
"""
import re
from datetime import date

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets/"
DEFAULT_BUH_ID = "1oOS63M1wwWEEoJLiJZbnlg3AZ6cs77QWJgMjcCuI05o"
MONTHS = {"январ": 1, "феврал": 2, "март": 3, "апрел": 4, "май": 5, "мая": 5, "июн": 6, "июл": 7, "август": 8,
          "сентябр": 9, "октябр": 10, "ноябр": 11, "декабр": 12}
DATE_RE = re.compile(r"^\s*(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})\s*$")
NO_DATE = "дата не указана, взята из строки выше"


def _num(v):
    s = str(v or "").replace(" ", "").replace(" ", "").replace(",", ".").strip()
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _txt(v):
    s = re.sub(r"\s+", " ", str(v or "")).strip()
    return s or None


def _date(v):
    m = DATE_RE.match(str(v or ""))
    if not m:
        return None
    y = int(m.group(3))
    y = y + 2000 if y < 100 else y
    try:
        return date(y, int(m.group(2)), int(m.group(1)))
    except ValueError:
        return None


def fetch(s, sheet_id):
    r = s.get(SHEETS_API + sheet_id, params={"fields": "sheets.properties.title"}, timeout=60)
    r.raise_for_status()
    titles = [x["properties"]["title"] for x in r.json().get("sheets", [])]
    want = [t for t in titles if t.strip().lower().startswith(("расход", "доход"))]
    r = s.get(SHEETS_API + sheet_id + "/values:batchGet",
              params=[("ranges", "'%s'!A1:Z1000" % t.replace("'", "''")) for t in want]
              + [("valueRenderOption", "FORMATTED_VALUE")], timeout=120)
    r.raise_for_status()
    return [(t, vr.get("values", [])) for t, vr in zip(want, r.json().get("valueRanges", []))]


def parse_expenses(values, today=None):
    today = today or date.today()
    out = []
    width = max((len(r) for r in values[:1]), default=18)
    for b, c0 in enumerate(range(0, max(width, 18), 6), 1):
        prev = None
        for i, r in enumerate(values[1:], 2):
            r = [str(x) for x in r] + [""] * (c0 + 7)
            raw, amt = r[c0].strip(), _num(r[c0 + 1])
            if amt is None or amt == 0:
                continue
            d, month, notes = _date(raw), None, []
            if d:
                prev = d
            elif raw:
                mo = next((v for k, v in MONTHS.items() if raw.lower().startswith(k)), None)
                if mo:
                    y = prev.year if prev else (today.year if mo <= today.month else today.year - 1)
                    month = "%04d-%02d" % (y, mo)
                else:
                    notes.append("дата «%s» не разобрана" % raw)
                    d = prev
            else:
                d = prev
                notes.append(NO_DATE)
            if d and not month:
                month = d.strftime("%Y-%m")
            note = _txt(r[c0 + 5])
            out.append({
                "id": "out|%d|%d" % (b, i), "kind": "out", "block": b, "row_no": i,
                "date": d.isoformat() if d else None, "date_raw": raw or None, "month": month,
                "amount": round(amt, 2), "currency": "KGS", "account": _txt(r[c0 + 4]),
                "counterparty": _txt(r[c0 + 2]), "category": _txt(r[c0 + 3]),
                "note": "; ".join([x for x in [note] + notes if x]) or None,
            })
    return out


def parse_income(values):
    if not values:
        return []
    head = [_txt(x) or "" for x in values[0]]
    out = []
    for i, r in enumerate(values[1:], 2):
        r = [str(x) for x in r] + [""] * len(head)
        first = r[0].strip()
        total = first.lower().startswith("итог")
        d = _date(first)
        if not d and not total:
            continue
        for c in range(1, len(head)):
            v = _num(r[c])
            if not v or not head[c]:
                continue
            h = head[c]
            cur = "USD" if h.upper().startswith("USD") or "$" in h else "RUB" if h.upper().startswith("RUB") else "KGS"
            acc = "Наличные" if h.lower().startswith("налич") else h
            out.append({
                "id": "%s|%d|%d" % ("total" if total else "in", i, c), "kind": "total" if total else "in",
                "block": None, "row_no": i, "date": d.isoformat() if d else None, "date_raw": first,
                "month": d.strftime("%Y-%m") if d else None, "amount": round(v, 2), "currency": cur,
                "account": acc, "counterparty": None, "category": None, "note": None,
            })
    return out


def parse(books, today=None):
    """Все листы «Расходы…» и «Доходы…» книги.

    id строки — это вид, блок и номер строки, без названия листа. Пока лист каждого вида один, id прежние.
    Если листов одного вида несколько (например, появился «Доходы 2027»), прежние id остаются у листа с самым
    коротким названием (при равной длине — у первого по порядку), а у остальных к id добавляется название листа.
    Без этого строки с одинаковыми номерами совпали бы по id, и загрузка всей таблицы падала.
    """
    kinds = [("out" if title.strip().lower().startswith("расход") else "in") for title, _ in books]
    main = {}
    for i, (title, _) in enumerate(books):
        k = kinds[i]
        if k not in main or len(title.strip()) < len(books[main[k]][0].strip()):
            main[k] = i
    rows = []
    for i, (title, values) in enumerate(books):
        part = parse_expenses(values, today) if kinds[i] == "out" else parse_income(values)
        if main[kinds[i]] != i:
            tag = re.sub(r"\s+", " ", title).strip().replace("|", "/")
            for x in part:
                x["id"] += "|" + tag
        rows += part
    return rows
