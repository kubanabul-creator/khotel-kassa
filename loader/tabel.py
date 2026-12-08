"""Табель сотрудников: Google-таблица «ТАБЕЛЬ», лист на месяц («December », «ноябрь», «aug»…).

Строка заголовка: «№ | Ф.И.О | Должность | Норма 1 выход (час) | 1 | 2 | … | 31 | Кол-во смен | аванс | примечания».
В клетке дня: часы («12», «9», «24», «5+12»), «off» — выходной, «стж» — стажировка, другой текст — пометка.
Год листа в названии не пишут: он восстанавливается по порядку листов (после декабря идёт январь следующего года).
"""
import re

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets/"
DEFAULT_TABEL_ID = "1jjvnUEyzUaCq094QiriuTRoyNjbvzhpTq1i4wxWzekI"
DEFAULT_START_YEAR = 2025

MONTHS = {
    "янв": 1, "jan": 1, "фев": 2, "feb": 2, "мар": 3, "mar": 3, "апр": 4, "apr": 4, "май": 5, "мая": 5, "may": 5,
    "июн": 6, "jun": 6, "июл": 7, "jul": 7, "авг": 8, "aug": 8, "сен": 9, "sep": 9, "окт": 10, "oct": 10,
    "ноя": 11, "nov": 11, "дек": 12, "dec": 12,
}


def month_of(title):
    t = title.strip().lower()
    for k, v in MONTHS.items():
        if t.startswith(k):
            return v
    return None


def _num(v):
    s = str(v or "").strip().replace(",", ".").replace(" ", "")
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def fetch(s, sheet_id):
    r = s.get(SHEETS_API + sheet_id, params={"fields": "sheets.properties.title"}, timeout=60)
    r.raise_for_status()
    titles = [x["properties"]["title"] for x in r.json().get("sheets", [])]
    r = s.get(SHEETS_API + sheet_id + "/values:batchGet",
              params=[("ranges", "'%s'!A1:BZ120" % t.replace("'", "''")) for t in titles]
              + [("valueRenderOption", "FORMATTED_VALUE")], timeout=120)
    r.raise_for_status()
    return [(t, vr.get("values", [])) for t, vr in zip(titles, r.json().get("valueRanges", []))]


def parse(books, start_year=DEFAULT_START_YEAR):
    rows, year, prev = [], start_year, None
    for title, values in books:
        mo = month_of(title)
        if not mo:
            continue
        if prev is not None and prev - mo >= 6:  # после декабря — январь следующего года
            year += 1
        prev = mo
        hdr = next((i for i, r in enumerate(values) if len(r) > 4 and str(r[1]).strip().lower().startswith("ф.и.о")), None)
        if hdr is None:
            continue
        h = [str(x).strip() for x in values[hdr]]
        daycols = [c for c, x in enumerate(h) if c >= 3 and re.fullmatch(r"\d{1,2}", x)]
        if not daycols:
            continue
        tail = {h[c].lower(): c for c in range(max(daycols) + 1, len(h)) if h[c]}
        col = lambda *names: next((tail[k] for k in tail for n in names if k.startswith(n)), None)
        c_total, c_adv, c_note = col("кол-во смен"), col("аванс"), col("прим")
        month = "%04d-%02d" % (year, mo)
        for i, r in enumerate(values[hdr + 1:], hdr + 2):
            r = [str(x) for x in r] + [""] * (len(h) + 2 - len(r))
            name = re.sub(r"\s+", " ", r[1]).strip()
            if not name:
                continue
            days = {}
            for c in daycols:
                d = int(h[c])
                days[str(d)] = r[c].strip()
            rows.append({
                "id": "%s|%d" % (month, i), "month": month, "sheet": title, "row_no": i,
                "name": name, "position": re.sub(r"\s+", " ", r[2]).strip() or None,
                "norm_hours": _num(r[3]), "days": days, "ndays": max(int(h[c]) for c in daycols),
                "sheet_total": _num(r[c_total]) if c_total is not None else None,
                "advance": _num(r[c_adv]) if c_adv is not None else None,
                "note": (r[c_note].strip() or None) if c_note is not None else None,
            })
    return rows
