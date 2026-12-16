"""Почта отеля: лист «digest» Google-таблицы, которую раз в час пишет скрипт mail/digest.gs в ящике отеля.

Колонки: kind | id | data (JSON). Строки с неизвестным kind или битым JSON пропускаются.
В таблице уже только суть писем: карты, коды, пароли и ссылки вырезаны скриптом.
"""
import json

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets/"
KINDS = {"meta", "sum", "wait", "sus"}


def fetch(s, sheet_id):
    r = s.get(SHEETS_API + sheet_id + "/values/digest!A1:C5000", timeout=60)
    r.raise_for_status()
    return r.json().get("values", [])


def parse(values):
    rows = []
    for v in values[1:]:
        if len(v) < 3 or v[0] not in KINDS:
            continue
        try:
            data = json.loads(v[2])
        except ValueError:
            continue
        if isinstance(data, dict):
            rows.append({"id": v[0] + "|" + str(v[1])[:200], "kind": v[0], "data": data})
    return rows
