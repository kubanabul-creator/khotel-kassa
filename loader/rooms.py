"""Ежедневная сводка по номерам: Google-таблица «Сводка», один лист на день («08.12.26»).

Колонки листа: A — номер, B — проживающий, C — заезд, D — выезд, E — гостей (PAX),
F — примечание («завтрак», «с/о» — выезд сегодня); G–J — заезжающий в этот номер:
гость, заезд, выезд, гостей. «ремонт» в колонке гостя — номер на ремонте.
"""
import re
from datetime import date
from urllib.parse import quote

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets/"
DEFAULT_SUMMARY_ID = "1jVY_0G_EKf7UYH5AvyvnLf96XQEkzhDuGSYk3UkOUbo"

TITLE_RE = re.compile(r"^\s*(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\s*$")
DATE_RE = re.compile(r"(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})")
CHECKOUT_RE = re.compile(r"[сc]\s*/\s*[оo]", re.I)


def _date(v):
    m = DATE_RE.search(str(v or ""))
    if not m:
        return None
    d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if y < 100:
        y += 2000
    try:
        return date(y, mo, d)
    except ValueError:
        return None


def _int(v):
    m = re.search(r"\d+", str(v or ""))
    return int(m.group()) if m else None


def _txt(v):
    s = re.sub(r"\s+", " ", str(v or "")).strip()
    return s or None


def fetch(s, sheet_id):
    """Все листы-дни таблицы: [(название, дата, строки)]."""
    r = s.get(SHEETS_API + sheet_id, params={"fields": "sheets.properties.title"}, timeout=60)
    r.raise_for_status()
    days = []
    for sh in r.json().get("sheets", []):
        title = sh["properties"]["title"]
        d = _date(title) if TITLE_RE.match(title) else None
        if d:
            days.append((title, d))
    out = []
    for i in range(0, len(days), 50):
        part = days[i:i + 50]
        r = s.get(SHEETS_API + sheet_id + "/values:batchGet",
                  params=[("ranges", "'%s'!A1:J200" % t.replace("'", "''")) for t, _ in part]
                  + [("valueRenderOption", "FORMATTED_VALUE")], timeout=120)
        r.raise_for_status()
        for (t, d), vr in zip(part, r.json().get("valueRanges", [])):
            out.append((t, d, vr.get("values", [])))
    return out


def parse(days):
    rows = []
    for title, day, values in days:
        head = _date(values[0][0]) if values and values[0] else None  # дата, вписанная вверху листа
        for i, row in enumerate(values, 1):
            row = list(row) + [""] * (10 - len(row))
            num = str(row[0]).strip()
            if not re.fullmatch(r"\d{3}", num):
                continue
            guest, note = _txt(row[1]), _txt(row[5])
            out = _date(row[3])
            if guest and "ремонт" in guest.lower() or note and "ремонт" in note.lower():
                status, guest = "Ремонт", None
            elif not guest:
                status = "Свободен"
            elif note and CHECKOUT_RE.search(note) or out and out <= day:
                status = "Выезд"
            else:
                status = "Занят"
            rows.append({
                "id": "%s|%s" % (title, num), "sheet": title, "date": day.isoformat(),
                "room": num, "floor": int(num[0]), "status": status, "guest": guest,
                "check_in": _date(row[2]).isoformat() if guest and _date(row[2]) else None,
                "check_out": out.isoformat() if guest and out else None,
                "pax": _int(row[4]) if guest else None,
                "breakfast": bool(guest and note and "завтрак" in note.lower()),
                "note": note, "row_no": i, "head_date": head.isoformat() if head else None,
                "arr_guest": _txt(row[6]),
                "arr_in": _date(row[7]).isoformat() if _txt(row[6]) and _date(row[7]) else None,
                "arr_out": _date(row[8]).isoformat() if _txt(row[6]) and _date(row[8]) else None,
                "arr_pax": _int(row[9]) if _txt(row[6]) else None,
            })
    return rows
