// Логины сотрудников K Hotel: создать и сменить пароль. Вызывает только владелец (проверяется по его сессии).
// Развёрнута в Supabase как функция `staff-access` (verify_jwt = false: проверка входа внутри).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const ORIGINS = ["https://kubanabul-creator.github.io", "http://localhost:8787", "http://127.0.0.1:8787", "http://localhost:8788"];
const DOMAIN = "kassa.khotel";
const LOGIN_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("Origin") ?? ""), "Content-Type": "application/json" };
  const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return out(405, { error: "Только POST" });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return out(401, { error: "Нужен вход" });
  const admin = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u?.user?.email) return out(401, { error: "Сессия недействительна, войдите заново" });
  const ownerEmail = u.user.email.toLowerCase();
  const { data: me } = await admin.from("allowed_emails").select("role").eq("email", ownerEmail).maybeSingle();
  if (me?.role !== "owner") return out(403, { error: "Только владелец" });
  // Клиент от имени владельца: его действия попадают в журнал с его именем
  const asOwner = createClient(URL, ANON || SERVICE, { auth: { persistSession: false }, global: { headers: { Authorization: "Bearer " + token } } });

  let body: Record<string, string> = {};
  try { body = await req.json(); } catch { return out(400, { error: "Неверный запрос" }); }
  const login = String(body.login ?? "").trim().toLowerCase();
  if (!LOGIN_RE.test(login)) return out(400, { error: "Логин: 3–32 символа, латинские буквы, цифры, точка, дефис или подчёркивание" });
  const email = login + "@" + DOMAIN;
  const password = String(body.password ?? "");
  if (password.length < 8) return out(400, { error: "Пароль должен быть не короче 8 символов" });

  const findUser = async () => {
    for (let page = 1; page < 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      const f = data.users.find((x) => (x.email ?? "").toLowerCase() === email);
      if (f) return f;
      if (data.users.length < 200) return null;
    }
    return null;
  };

  try {
    if (body.action === "create") {
      const role = String(body.role ?? "custom");
      if (role === "owner") return out(400, { error: "Роль владельца с сайта не выдаётся" });
      if (await findUser()) return out(409, { error: "Такой логин уже есть" });
      const note = String(body.note ?? "").trim().slice(0, 120) || null;
      // Если логин остался в списке от прошлой неудачной попытки — убираем и добавляем заново (обычная вставка, без upsert)
      await asOwner.from("allowed_emails").delete().eq("email", email);
      const { error: ie } = await asOwner.from("allowed_emails").insert({ email, note, role, perms: [] });
      if (ie) return out(400, { error: "Не удалось добавить в список доступа: " + ie.message });
      const { error: ce } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (ce) {
        await asOwner.from("allowed_emails").delete().eq("email", email);
        return out(400, { error: "Не удалось создать логин: " + ce.message });
      }
      await asOwner.rpc("log_event2", { p_action: "Создал(а) логин", p_label: email + (note ? " · " + note : "") });
      return out(200, { ok: true, email });
    }
    if (body.action === "password") {
      const f = await findUser();
      if (!f) return out(404, { error: "Логин не найден" });
      const { error } = await admin.auth.admin.updateUserById(f.id, { password });
      if (error) return out(400, { error: "Пароль не сменён. Причина: " + error.message });
      await asOwner.rpc("log_event2", { p_action: "Сменил(а) пароль", p_label: email });
      return out(200, { ok: true });
    }
    return out(400, { error: "Неизвестное действие" });
  } catch (e) {
    return out(500, { error: "Ошибка сервера: " + (e instanceof Error ? e.message : String(e)) });
  }
});
