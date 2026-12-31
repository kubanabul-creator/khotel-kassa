"""Табель из «ИИ-консьержа» (отдельный сайт и отдельная база).

Решение владельца 28.12.2026: смены ставят только в консьерже, «Касса» табель читает и у себя не заводит.
Консьерж отдаёт месяц функцией `tabel-out`: GET ?month=ГГГГ-ММ, заголовок x-tabel-key (ключ лежит в .env как TABEL_KEY,
такой же — в Secrets консьержа). Ответ собирает его функция базы shift_export:

    {"month": "2027-01", "ndays": 31, "pay": "plan" | "fact", "norm": 12, "at": "...",
     "rows": [{"id": "<логин>", "name": "...", "role": "front", "position": "Ресепшн", "active": true, "norm": 12,
               "days": {"1": "12", "2": "off", "3": "12+3", "4": "отп", "5": "б/л", "6": "стж", "7": "н"},
               "diff": [{"day": 3, "late": 20, "hours": 3, "absent": true, "note": "..."}], "checked": ["Имя"]}]}

Клетки уже в виде «Кассы»: часы, off, отп — отпуск, б/л — больничный, стж — стажировка, н — не вышел.
norm в строке — обычная длина плановой смены этого человека (смены = часы ÷ норма); нет её — берётся общая norm.
Строки пишутся в ту же таблицу `timesheet`, id «ГГГГ-ММ|c:<логин>»: по «|c:» сайт узнаёт их и не даёт менять.
Строки, которые вели в «Кассе» вручную, загрузчик не трогает. Аванс (`advance`) в строке консьержа вписывают на сайте:
загрузчик это поле не присылает и поэтому не затирает.
"""
import json
import re
import sys
from datetime import date

DEFAULT_URL = "https://drbgghnbymqosxeijxhh.supabase.co/functions/v1/tabel-out"
SHEET = "ИИ-консьерж"
MARK = "|c:"
MONTH_RE = re.compile(r"^20\d\d-(0[1-9]|1[0-2])$")


def months(today=None, since=None):
    """Прошлый, текущий и следующий месяц: прошлый ещё правят и проверяют, следующий планируют заранее.

    since («ГГГГ-ММ», TABEL_FROM в .env) — с какого месяца табель ведётся в консьерже: более ранние не запрашиваются.
    """
    t = today or date.today()
    out = []
    for k in (-1, 0, 1):
        y, m = t.year, t.month + k
        if m < 1:
            y, m = y - 1, 12
        elif m > 12:
            y, m = y + 1, 1
        out.append("%04d-%02d" % (y, m))
    if since:
        if not MONTH_RE.match(since):
            raise ValueError("TABEL_FROM должен быть в виде ГГГГ-ММ, а не «%s»" % since)
        out = [m for m in out if m >= since]
    return out


def fetch(s, url, key, month):
    r = s.get(url, params={"month": month}, headers={"x-tabel-key": key}, timeout=60)
    if r.status_code != 200:
        raise RuntimeError("консьерж ответил %s на месяц %s" % (r.status_code, month))
    data = r.json()
    if not isinstance(data, dict) or data.get("month") != month or not isinstance(data.get("rows"), list):
        raise RuntimeError("непонятный ответ консьержа на месяц %s" % month)
    return data


def _hours(v):
    v = float(v)
    return ("%d" % v) if v == int(v) else ("%.1f" % v).replace(".", ",")


def _norm(v):
    """Норма выхода в часах: положительное число, иначе None (тогда сайт берёт 12)."""
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v if 0 < v <= 24 else None


def note_of(row, pay):
    """Коротко, чем месяц отличался от графика: это видно в «Кассе» рядом с человеком."""
    diff = row.get("diff") or []
    late = [int(d["late"]) for d in diff if d.get("late")]
    more = sum(float(d["hours"]) for d in diff if (d.get("hours") or 0) > 0)
    less = -sum(float(d["hours"]) for d in diff if (d.get("hours") or 0) < 0)
    absent = sum(1 for d in diff if d.get("absent"))
    parts = []
    if late:
        parts.append("опозданий: %d (%d мин)" % (len(late), sum(late)))
    if more:
        parts.append("задержался: +%s ч" % _hours(more))
    if less:
        parts.append("ушёл раньше: %s ч" % _hours(less))
    if absent:
        parts.append("не вышел: %d" % absent)
    if parts and pay != "fact":
        parts.append("часы в клетках по графику")
    checked = [str(x) for x in (row.get("checked") or []) if x]
    if checked:
        parts.append("проверено: " + ", ".join(checked))
    if row.get("active") is False:
        parts.append("в консьерже отключён")
    return "; ".join(parts)[:300] or None


def parse(data):
    month = data["month"]
    if not MONTH_RE.match(month):
        raise ValueError("месяц «%s»" % month)
    ndays = int(data.get("ndays") or 31)
    norm = data.get("norm")
    rows = []
    for r in data["rows"]:
        login = str(r.get("id") or "").strip()
        name = re.sub(r"\s+", " ", str(r.get("name") or "")).strip()
        if not login:
            continue
        days = {}
        for k, v in (r.get("days") or {}).items():
            if re.fullmatch(r"\d{1,2}", str(k)) and 1 <= int(k) <= ndays and v is not None:
                days[str(int(k))] = str(v).strip()[:40]
        rows.append({
            "id": month + MARK + login, "month": month, "sheet": SHEET, "row_no": None,
            "name": name or login, "position": re.sub(r"\s+", " ", str(r.get("position") or "")).strip() or None,
            "norm_hours": _norm(r.get("norm")) or _norm(norm), "days": days, "ndays": ndays,
            "note": note_of(r, data.get("pay")),
        })
    return rows


FIELDS = ("name", "position", "norm_hours", "days", "ndays", "note")


def changed(new, old):
    """Строка отличается от той, что уже в базе (norm_hours приходит то 12, то 12.0)."""
    if old is None:
        return True
    for f in FIELDS:
        a, b = new.get(f), old.get(f)
        if f == "norm_hours":
            a, b = (None if a is None else float(a)), (None if b is None else float(b))
        if a != b:
            return True
    return False


def plan(parsed, existing, fetched_months):
    """Что записать и что убрать. existing — строки консьержа, которые сейчас в базе, за те же месяцы.

    Убирается строка человека, которого в ответе за месяц больше нет. Если ответ за месяц пустой целиком, а в базе
    строки есть, ничего не убирается: скорее сбой у консьержа, чем настоящий пустой табель. Такие месяцы — в empty.
    """
    old = {x["id"]: x for x in existing}
    keep = {x["id"] for x in parsed}
    full = {x["month"] for x in parsed}
    write = [x for x in parsed if changed(x, old.get(x["id"]))]
    drop = [i for i, x in old.items() if x.get("month") in fetched_months and x.get("month") in full and i not in keep]
    empty = sorted({x.get("month") for x in old.values() if x.get("month") in fetched_months and x.get("month") not in full})
    return write, drop, empty


if __name__ == "__main__":
    # Проверка без сети и без ключа: python3 loader/concierge_tabel.py ответ.json
    with open(sys.argv[1], encoding="utf-8") as fh:
        for row in parse(json.load(fh)):
            print(json.dumps(row, ensure_ascii=False))
