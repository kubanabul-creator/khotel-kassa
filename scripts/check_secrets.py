#!/usr/bin/env python3
"""Проверка перед commit: в git не должны попасть ключи, пароли и данные гостей.

Проверяет файлы, добавленные в commit (git diff --cached). С флагом --all проверяет все файлы репозитория.
Возвращает код 1 и список находок, если что-то подозрительное.
"""
import base64, json, re, subprocess, sys

BLOCK_NAMES = re.compile(r"(^|/)(\.env(\..+)?|.*\.pem|.*\.key|.*\.p12|.*\.csv|.*\.xlsx?)$|(^|/)(secrets|dumps)/")
ALLOW_NAMES = re.compile(r"(^|/)\.env\.example$")
PATTERNS = [
    (re.compile(r"sb_secret_[A-Za-z0-9_\-]{10,}"), "секретный ключ Supabase (sb_secret_)"),
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "приватный ключ"),
    (re.compile(r'"private_key(_id)?"\s*:'), "ключ сервисного аккаунта Google"),
    (re.compile(r'"type"\s*:\s*"service_account"'), "файл сервисного аккаунта Google"),
    (re.compile(r"(?i)(password|passwd|пароль)\s*[:=]\s*['\"][^'\"]{4,}"), "пароль в коде"),
    (re.compile(r"SUPABASE_SERVICE_KEY\s*=\s*\S{20,}"), "service key в файле"),
    (re.compile(r"ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"), "токен GitHub"),
    (re.compile(r"AIza[0-9A-Za-z_\-]{30,}"), "ключ Google API"),
    (re.compile(r"Остаток к началу смены|ОСТАТОК В КАССЕ.*\d"), "похоже на выгрузку листов кассы (данные гостей)"),
]
JWT = re.compile(r"eyJ[A-Za-z0-9_\-]{10,}\.(eyJ[A-Za-z0-9_\-]{10,})\.[A-Za-z0-9_\-]{10,}")


def jwt_role(payload):
    try:
        pad = payload + "=" * (-len(payload) % 4)
        return json.loads(base64.urlsafe_b64decode(pad)).get("role")
    except Exception:
        return None


def files(all_files):
    cmd = ["git", "ls-files"] if all_files else ["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR"]
    return [f for f in subprocess.check_output(cmd, text=True).splitlines() if f]


def content(path, all_files):
    try:
        if all_files:
            with open(path, "rb") as fh:
                return fh.read().decode("utf-8", "ignore")
        return subprocess.check_output(["git", "show", ":" + path]).decode("utf-8", "ignore")
    except Exception:
        return ""


def main():
    all_files = "--all" in sys.argv
    problems = []
    for f in files(all_files):
        if f.startswith("site/js/vendor/") or f == "scripts/check_secrets.py":
            continue
        if BLOCK_NAMES.search(f) and not ALLOW_NAMES.search(f):
            problems.append("%s: такой файл нельзя коммитить" % f)
            continue
        if f.endswith(".json"):
            problems.append("%s: json-файлы в репозитории не нужны (могут быть ключи или данные)" % f)
            continue
        text = content(f, all_files)
        for rx, what in PATTERNS:
            if rx.search(text):
                problems.append("%s: %s" % (f, what))
        for m in JWT.finditer(text):
            role = jwt_role(m.group(1))
            if role and role != "anon":
                problems.append("%s: JWT с ролью %s (секретный ключ)" % (f, role))
    if problems:
        print("Проверка секретов НЕ пройдена:")
        for p in problems:
            print("  - " + p)
        sys.exit(1)
    print("Проверка секретов: ок, ключей и данных не найдено.")


if __name__ == "__main__":
    main()
