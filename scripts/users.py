#!/usr/bin/env python3
"""Доступ сотрудников к отчёту «Касса K Hotel»: логин и пароль.

  python3 scripts/users.py add elnura --name "Эльнура, бухгалтер"   добавить (пароль спросит)
  python3 scripts/users.py add burul --name "Бурул" --role reception   ресепшен
  python3 scripts/users.py add aigul --name "Айгуль" --role housekeeping   старший менеджер housekeeping
  python3 scripts/users.py role burul accountant                      поменять роль
Какие разделы видит сотрудник, владелец меняет галочками на сайте: вкладка «Доступы».
  python3 scripts/users.py password elnura                           задать новый пароль
  python3 scripts/users.py remove elnura                             убрать доступ
  python3 scripts/users.py list                                      кто имеет доступ
  python3 scripts/users.py add-email name@example.com                доступ по ссылке на почту

Логин хранится в Supabase как служебный адрес <логин>@kassa.khotel — писем на него не бывает.
Пароль вводится в терминале и нигде не показывается; в Supabase он хранится только в виде хеша.
Ключи берутся из .env (SUPABASE_URL, SUPABASE_SERVICE_KEY), как у скрипта загрузки.
"""
import argparse
import getpass
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOMAIN = "kassa.khotel"
ROLES = ("accountant", "reception", "housekeeping", "custom", "manager", "owner")
# Разделы сайта по умолчанию; дальше владелец меняет их галочками во вкладке «Доступы»
PERMS = {}
ROLE_RU = {"owner": "владелец", "accountant": "бухгалтер", "manager": "бухгалтер", "reception": "ресепшен",
           "housekeeping": "старший менеджер housekeeping", "custom": "своя настройка"}
LOGIN_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{2,31}$")


def load_env():
    path = os.path.join(ROOT, ".env")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


class Admin:
    def __init__(self):
        import requests
        url = os.environ.get("SUPABASE_URL", "").rstrip("/")
        key = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
        if not url or not key:
            sys.exit("В .env нет SUPABASE_URL или SUPABASE_SERVICE_KEY")
        self.url = url
        self.s = requests.Session()
        self.s.headers.update({"apikey": key, "Content-Type": "application/json"})
        if key.startswith("eyJ"):
            self.s.headers["Authorization"] = "Bearer " + key

    def call(self, method, path, what, **kw):
        r = self.s.request(method, self.url + path, timeout=60, **kw)
        if r.status_code >= 300:
            try:
                msg = r.json().get("msg") or r.json().get("message") or r.text
            except ValueError:
                msg = r.text
            sys.exit("Не получилось %s: %s %s" % (what, r.status_code, str(msg)[:200]))
        return r.json() if r.text else None

    def users(self):
        out, page = [], 1
        while True:
            j = self.call("GET", "/auth/v1/admin/users", "получить список", params={"page": page, "per_page": 200})
            batch = j.get("users", []) if isinstance(j, dict) else j
            out.extend(batch)
            if len(batch) < 200:
                return out
            page += 1

    def find(self, email):
        return next((u for u in self.users() if (u.get("email") or "").lower() == email), None)

    def allow(self, email, note, role="manager"):
        self.call("POST", "/rest/v1/allowed_emails", "добавить в список доступа",
                  params={"on_conflict": "email"}, data=json.dumps({"email": email, "note": note, "role": "accountant" if role == "manager" else role, "perms": []}),
                  headers={"Prefer": "resolution=merge-duplicates,return=minimal"})

    def set_role(self, email, role):
        self.call("PATCH", "/rest/v1/allowed_emails", "поменять роль",
                  params={"email": "eq." + email}, data=json.dumps({"role": "accountant" if role == "manager" else role}), headers={"Prefer": "return=minimal"})

    def disallow(self, email):
        self.call("DELETE", "/rest/v1/allowed_emails", "убрать из списка доступа",
                  params={"email": "eq." + email}, headers={"Prefer": "return=minimal"})

    def allowed(self):
        return self.call("GET", "/rest/v1/allowed_emails", "прочитать список доступа",
                         params={"select": "email,note,role,added_at", "order": "added_at"})


def to_email(login):
    login = login.strip().lower()
    if "@" in login:
        return login
    if not LOGIN_RE.match(login):
        sys.exit("Логин: 3–32 символа, латинские буквы, цифры, точка, дефис или подчёркивание. Например: elnura")
    return "%s@%s" % (login, DOMAIN)


def ask_password():
    for _ in range(3):
        p1 = getpass.getpass("Пароль (не меньше 8 символов, на экране не видно): ")
        if len(p1) < 8:
            print("Слишком короткий, нужно хотя бы 8 символов.")
            continue
        if getpass.getpass("Ещё раз тот же пароль > ") != p1:
            print("Пароли не совпали.")
            continue
        return p1
    sys.exit("Пароль не задан.")


def main():
    ap = argparse.ArgumentParser(description="Доступ сотрудников к отчёту по кассе")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add", help="добавить сотрудника с логином и паролем")
    a.add_argument("login")
    a.add_argument("--name", default="", help="кто это, для списка (например «Эльнура, бухгалтер»)")
    a.add_argument("--role", default="accountant", choices=ROLES,
                   help="accountant — бухгалтер, reception — ресепшен, housekeeping — старший менеджер housekeeping, custom — разделы отмечаются на сайте; что видит каждая роль, владелец задаёт во вкладке «Доступы»")
    rl = sub.add_parser("role", help="поменять роль: owner, manager или reception")
    rl.add_argument("login")
    rl.add_argument("role", choices=ROLES)
    sub.add_parser("password", help="задать новый пароль").add_argument("login")
    sub.add_parser("remove", help="убрать доступ").add_argument("login")
    sub.add_parser("list", help="кто имеет доступ")
    e = sub.add_parser("add-email", help="доступ по ссылке на настоящую почту")
    e.add_argument("email")
    e.add_argument("--name", default="")
    e.add_argument("--role", default="accountant", choices=ROLES)
    args = ap.parse_args()
    load_env()
    adm = Admin()

    if args.cmd == "list":
        users = {(u.get("email") or "").lower(): u for u in adm.users()}
        rows = adm.allowed()
        if not rows:
            print("Список доступа пуст.")
        for r in rows:
            em = r["email"]
            who = em[:-len("@" + DOMAIN)] if em.endswith("@" + DOMAIN) else em
            kind = "логин и пароль" if em.endswith("@" + DOMAIN) else "ссылка на почту"
            u = users.get(em)
            last = (u or {}).get("last_sign_in_at") or ""
            print("%-24s %-16s %-26s %-26s последний вход: %s" % (who, kind, r.get("note") or "", ROLE_RU.get(r.get("role"), r.get("role") or ""),
                                                             last[:16].replace("T", " ") or "ещё не входил(а)"))
        return

    if args.cmd == "add-email":
        email = args.email.strip().lower()
        adm.allow(email, args.name or None, args.role)
        print("Готово: %s может войти по ссылке на почту (%s)." % (email, ROLE_RU[args.role]))
        return

    email = to_email(args.login)
    if args.cmd == "role":
        adm.set_role(email, args.role)
        print("Готово: %s теперь %s." % (args.login, ROLE_RU[args.role]))
        return
    if args.cmd == "add":
        if adm.find(email):
            sys.exit("Такой логин уже есть. Новый пароль: python3 scripts/users.py password %s" % args.login)
        pw = ask_password()
        adm.allow(email, args.name or None, args.role)  # сначала список: без него Supabase не даст создать пользователя
        adm.call("POST", "/auth/v1/admin/users", "создать пользователя", data=json.dumps({
            "email": email, "password": pw, "email_confirm": True,
            "user_metadata": {"login": args.login.strip().lower(), "name": args.name}}))
        print("Готово: логин «%s» может входить на сайт. Пароль передайте сотруднику лично." % args.login.strip().lower())
    elif args.cmd == "password":
        u = adm.find(email)
        if not u:
            sys.exit("Логин «%s» не найден." % args.login)
        pw = ask_password()
        adm.call("PUT", "/auth/v1/admin/users/" + u["id"], "сменить пароль", data=json.dumps({"password": pw}))
        print("Готово: пароль для «%s» изменён." % args.login)
    elif args.cmd == "remove":
        adm.disallow(email)
        u = adm.find(email)
        if u:
            adm.call("DELETE", "/auth/v1/admin/users/" + u["id"], "удалить пользователя")
        print("Готово: у «%s» больше нет доступа к отчёту." % args.login)


if __name__ == "__main__":
    main()
