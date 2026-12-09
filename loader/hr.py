"""Google-таблица «ЗП ОсОО "Кай" K hotel»: штатное расписание и зарплатные ведомости по месяцам.

Лист «Штат.расписание»: два блока рядом (на старую и на текущую дату); берётся правый — самый новый.
Колонки блока: № | Ф.И.О. | должность | оклад/за выход | (дата или примечание).
Листы-месяцы («Октябрь», «Ноябрь»…): № | Ф.И.О. | должность | оклад | аванс с ЗП | доп. аванс | кол-во смен |
Начислено | К выплате | (примечания). Год месяца берётся из даты штатного расписания.
"""
import re
from datetime import date

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets/"
DEFAULT_HR_ID = "1xXEgYOXOwytQBNW4u4E-5FWyyp9n8zZRP0K65stzpiQ"
MONTHS = {"январ": 1, "феврал": 2, "март": 3, "апрел": 4, "май": 5, "мая": 5, "июн": 6, "июл": 7, "август": 8,
          "сентябр": 9, "октябр": 10, "ноябр": 11, "декабр": 12}
DATE_RE = re.compile(r"(\d{1,2})\.(\d{1,2})\.(\d{4})")


def _num(v):
    s = str(v or "").replace(" ", "").replace(" ", "").replace(",", ".").strip()
    if not s or "$" in s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _txt(v):
    s = re.sub(r"\s+", " ", str(v or "")).strip()
    return s or None


def fetch(s, sheet_id):
    r = s.get(SHEETS_API + sheet_id, params={"fields": "sheets.properties.title"}, timeout=60)
    r.raise_for_status()
    titles = [x["properties"]["title"] for x in r.json().get("sheets", [])]
    want = [t for t in titles if t.lower().startswith("штат") or any(t.lower().startswith(k) for k in MONTHS)]
    r = s.get(SHEETS_API + sheet_id + "/values:batchGet",
              params=[("ranges", "'%s'!A1:N200" % t.replace("'", "''")) for t in want]
              + [("valueRenderOption", "FORMATTED_VALUE")], timeout=120)
    r.raise_for_status()
    return [(t, vr.get("values", [])) for t, vr in zip(want, r.json().get("valueRanges", []))]


def parse_staff(books):
    """Правый (самый новый) блок штатного расписания → строки для таблицы staff, и дата расписания."""
    for title, values in books:
        if not title.lower().startswith("штат"):
            continue
        # где начинается правый блок: колонка с «№» в строке заголовков после первой
        hdr = next((i for i, r in enumerate(values) if "Ф.И.О." in [str(c).strip() for c in r]), None)
        if hdr is None:
            return [], None
        cols = [c for c, x in enumerate(values[hdr]) if str(x).strip() == "№"]
        c0 = cols[-1]
        when = None
        for r in values[:hdr]:
            for c in range(c0, len(r)):
                m = DATE_RE.search(str(r[c]))
                if m:
                    when = date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        rows = []
        for i, r in enumerate(values[hdr + 1:], hdr + 2):
            r = [str(x) for x in r] + [""] * 12
            no, name, pos, pay, extra = r[c0], r[c0 + 1], r[c0 + 2], r[c0 + 3], r[c0 + 4]
            if not re.fullmatch(r"\d{1,3}", no.strip()) or not (_txt(name) or _txt(pos)):
                continue
            name = _txt(name) or ""
            vacancy = not re.search(r"[A-Za-zА-Яа-яЁё]", name)
            v = _num(pay)
            note = []
            hired = None
            if extra.strip():
                m = DATE_RE.search(extra)
                if m:
                    hired = "%s-%02d-%02d" % (m.group(3), int(m.group(2)), int(m.group(1)))
                else:
                    note.append(extra.strip())
            usd = None
            if v is None and "$" in pay:
                usd = _num(pay.replace("$", ""))
            elif v is None and pay.strip():
                note.insert(0, "оклад " + pay.strip())
            pct = None
            for i2, n in enumerate(list(note)):
                m = re.search(r"(\d+(?:[.,]\d+)?)\s*%", n)
                if m and "оборот" in n:
                    pct = float(m.group(1).replace(",", "."))
                    note.remove(n)
            if vacancy:
                note.insert(0, "вакансия")
            rows.append({
                "sort": int(no), "position": _txt(pos) or "", "full_name": "" if vacancy else name, "rate_count": 1,
                "shift_rate": v if v is not None and v < 10000 else None,
                "salary": v if v is not None and v >= 10000 else None,
                "norm_hours": 12 if v is not None and v < 10000 else None,
                "hired": hired, "note": "; ".join(note) or None, "salary_usd": usd, "bonus_pct": pct,
            })
        return rows, when
    return [], None


def parse_payroll(books, year_hint=None):
    """Ведомости по месяцам → строки таблицы payroll."""
    year_hint = year_hint or date.today()
    out = []
    for title, values in books:
        t = title.strip().lower()
        mo = next((v for k, v in MONTHS.items() if t.startswith(k)), None)
        if not mo:
            continue
        year = year_hint.year if mo <= year_hint.month else year_hint.year - 1
        month = "%04d-%02d" % (year, mo)
        hdr = next((i for i, r in enumerate(values) if "Ф.И.О." in [str(c).strip() for c in r]), None)
        if hdr is None:
            continue
        for i, r in enumerate(values[hdr + 1:], hdr + 2):
            r = [str(x) for x in r] + [""] * 14
            name, pos = _txt(r[1]), _txt(r[2])
            if not name or name.lower().startswith("итого") or not (pos or _num(r[7]) or _num(r[8])):
                continue
            if not re.search(r"[A-Za-zА-Яа-яЁё]", name):
                name = "вакансия"
            turnover = None
            if "%" in name and not pos:  # «3,5% ген. директора» — бонус с оборота, не строка сотрудника
                pos = "бонус с оборота"
                turnover = next((_num(c) for c in r[9:13] if _num(c)), None)
            if (r[0] or "").strip().startswith("3,5%") or "директора" in (r[0] or ""):
                continue
            out.append({
                "id": "%s|%d" % (month, i), "month": month, "sheet": title, "row_no": i,
                "name": name, "position": pos, "rate": _txt(r[3]), "rate_num": _num(r[3]),
                "advance": _num(r[4]), "extra_advance": _num(r[5]), "shifts": _num(r[6]),
                "accrued": _num(r[7]), "to_pay": _num(r[8]),
                "note": "; ".join(x for x in (_txt(c) for c in r[9:13]) if x) or None, "turnover": turnover,
            })
    return out
