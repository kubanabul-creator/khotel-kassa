# Касса K Hotel

Закрытый отчёт по кассе ресепшена. Скрипт загрузки берёт листы смен из Google-таблицы и кладёт разобранные данные в Supabase. Сайт на GitHub Pages показывает отчёт только тем, кто вошёл по ссылке из почты и чья почта есть в списке.

```
Google-таблица ──(скрипт загрузки, раз в час)──▶ Supabase ──(вход по почте, RLS)──▶ сайт
```

## Что где лежит

| Папка | Что внутри |
|---|---|
| `site/` | Сайт для GitHub Pages: вход, отчёт (вкладки «Обзор», «Откуда деньги», «Расходы», «Неделя», «Аналитика»), тема, печать |
| `loader/` | Скрипт загрузки `kassa_loader.py` (Python) |
| `supabase/schema.sql` | Таблицы и правила доступа (уже применены в проекте) |
| `deploy/` | Примеры systemd service и timer для сервера |
| `scripts/check_secrets.py` | Проверка перед commit: нет ли ключей и данных |

В репозитории нет ни ключей, ни данных кассы. Ключи лежат только в `.env` и `secrets/`, а эти файлы в git не попадают.

## Защита данных

- На всех таблицах включена Row Level Security. Читать может только вошедший пользователь, чья почта есть в `allowed_emails`.
- Без входа любой запрос возвращает пустой ответ `[]`.
- Записывать может только скрипт загрузки по service key. У сайта есть только публичный ключ (publishable), записать им ничего нельзя.
- Ссылку для входа можно получить только для почты из списка, остальным Supabase отказывает ещё при регистрации.

## Запуск загрузки вручную

1. Один раз установить библиотеки:
   ```bash
   python3 -m pip install --user -r loader/requirements.txt
   ```
2. Скопировать `.env.example` в `.env` и вписать значения:
   - `SUPABASE_SERVICE_KEY`: Supabase → Project Settings → API Keys → `service_role` (secret);
   - `GOOGLE_SA_JSON`: путь к JSON-файлу сервисного аккаунта, например `secrets/google-sa.json`.
3. Проверить, что таблица читается, ничего не записывая:
   ```bash
   python3 loader/kassa_loader.py --dry-run
   ```
4. Загрузить:
   ```bash
   python3 loader/kassa_loader.py
   ```

Повторный запуск дублей не создаёт. Строки обновляются по ключу «лист + строка + вид», а строки, удалённые из таблицы, удаляются и из базы.

### Сервисный аккаунт Google (один раз)

1. Откройте https://console.cloud.google.com/, создайте проект (например, `khotel-kassa`).
2. «APIs & Services» → «Library» → найдите **Google Sheets API** → Enable.
3. «IAM & Admin» → «Service Accounts» → «Create service account», имя `kassa-reader`. Роли можно не выдавать.
4. Откройте созданный аккаунт → «Keys» → «Add key» → «Create new key» → JSON. Файл скачается. Положите его в `secrets/google-sa.json`.
5. Скопируйте почту аккаунта (вида `kassa-reader@...iam.gserviceaccount.com`) и откройте ей Google-таблицу «Касса декабрь»: «Настройки доступа» → добавить эту почту → **Читатель**.

**Новый месяц: ничего делать не нужно.** Загрузчик сам находит все таблицы кассы в папке «Финансы и касса» (`KASSA_FOLDER_ID`) и её подпапках. Достаточно создать таблицу нового месяца в этой папке. Если таблица лежит вне папки, впишите её id в `KASSA_SHEET_ID` через запятую.

- Берутся листы с названием-датой смены: `01.12.2026 А`, `01.10.26 B`, `01/03/26 A`. Остальные листы пропускаются.
- Если одна смена есть в нескольких таблицах, берётся таблица, где больше всего смен этого месяца. Таблицы «Copy of …» и «Копия …» пропускаются.
- Смены раньше `KASSA_FROM` (по умолчанию 2026-02-01) не загружаются: до февраля 2026 колонки на листах стояли иначе.
- Для поиска по папке в Google Cloud должен быть включён **Google Drive API**, а папка открыта сервисному аккаунту на чтение.

## Доступ сотрудников: логин и пароль

Сотрудники входят по логину и паролю, а владелец может входить и по ссылке на почту. Всё делается командой из папки репозитория (на Mac или на сервере, где есть `.env`):

```bash
python3 scripts/users.py add elnura --name "Эльнура, бухгалтер"   # добавить, пароль спросит
python3 scripts/users.py password elnura                           # задать новый пароль
python3 scripts/users.py remove elnura                             # убрать доступ
python3 scripts/users.py list                                      # кто имеет доступ и когда входил
python3 scripts/users.py add-email name@example.com                # доступ по ссылке на почту
```

- Логин: латинские буквы, цифры, точка, дефис, от 3 символов. Пароль: не меньше 8 символов.
- Пароль вводится в терминале и на экране не виден. В Supabase он хранится только в зашифрованном виде (хеш).
- Внутри Supabase логин хранится как служебный адрес `<логин>@kassa.khotel`. Писем на него не бывает, настоящая почта сотруднику не нужна.
- После `remove` сотрудник сразу перестаёт видеть цифры, даже если он уже вошёл.

**Про ссылки на почту.** Встроенная почта Supabase отправляет письма только участникам организации Supabase и не больше двух в час. Если ссылки нужны не только владельцу, подключите свою почту: Supabase → Authentication → Emails → SMTP Settings. Для входа по логину и паролю это не нужно.

## Сайт

- Адрес сайта нужно один раз добавить в Supabase: Authentication → URL Configuration → **Site URL** и **Redirect URLs** (например, `https://<логин>.github.io/khotel-kassa/`).
- GitHub Pages: Settings → Pages → Source: **GitHub Actions**. Сайт (папка `site/`) публикуется сам после каждого push в `main` (`.github/workflows/pages.yml`).
- Проверить локально:
  ```bash
  cd site && python3 -m http.server 8787
  ```
  Затем откройте http://127.0.0.1:8787. Для входа с локального адреса добавьте его в Redirect URLs.

Порог инкассации и лимиты расходов задаются на вкладке «Аналитика» и хранятся в браузере.

## На сервере (раз в час)

```bash
git clone <адрес репозитория> ~/khotel-kassa
cd ~/khotel-kassa
python3 -m pip install --user -r loader/requirements.txt
# положить .env и secrets/google-sa.json вручную, затем:
chmod 600 .env secrets/google-sa.json
python3 loader/kassa_loader.py            # проверить вручную
sudo cp deploy/kassa-loader.service deploy/kassa-loader.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kassa-loader.timer
systemctl list-timers kassa-loader.timer   # когда следующий запуск
journalctl -u kassa-loader.service -n 20   # что было при последнем запуске
```

### Без прав администратора (как на сервере khotel)

Библиотеки ставятся из пакетов Ubuntu (один раз, нужен пароль администратора):

```bash
sudo apt install -y python3-requests python3-google-auth
```

Таймер запускается от имени пользователя:

```bash
mkdir -p ~/.config/systemd/user
cp deploy/user/kassa-loader.service deploy/user/kassa-loader.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now kassa-loader.timer
systemctl --user list-timers kassa-loader.timer
journalctl --user -u kassa-loader.service -n 20
```

Чтобы таймер работал без входа в систему, у пользователя должен быть включён linger (`loginctl show-user $USER -p Linger` → `yes`).

## Перед каждым commit

Проверка включается один раз:

```bash
git config core.hooksPath .githooks
```

После этого commit не пройдёт, если в нём есть ключи, json-файлы, `.env` или выгрузка листов кассы. Проверить весь репозиторий вручную:

```bash
python3 scripts/check_secrets.py --all
```


## Сводка по номерам

Вкладка «Номера» показывает таблицу «Сводка», которую ресепшен заполняет каждое утро: один лист на день с названием вида `08.12.26`. На листе: номер, проживающий, заезд, выезд, гостей, примечание («завтрак», «с/о» — выезд сегодня), справа — заезжающий в этот номер. «ремонт» в колонке гостя означает номер на ремонте.

Загрузчик читает сводку каждый час вместе с кассой (файл `loader/rooms.py`, таблица `rooms_daily` в Supabase, закрыта так же, как касса). Сервисному аккаунту нужен доступ «Читатель» к таблице. Если сводку загрузить не удалось, касса всё равно загружается. Другую таблицу сводки можно указать в `.env` через `KASSA_SUMMARY_ID`.
