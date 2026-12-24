// Ruke hue notices Gmail se email karta hai.
// Isay ya to admin (apne login se) bula sakta hai, ya rozana ka cron (apni key se).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@7";
import { buildEmail } from "./email.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const fromSet = (k: string) => { try { return JSON.parse(env(k)).default ?? ""; } catch { return ""; } };
const url = env("SUPABASE_URL");
const publicKey = fromSet("SUPABASE_PUBLISHABLE_KEYS") || env("SUPABASE_ANON_KEY");
const secretKey = fromSet("SUPABASE_SECRET_KEYS") || env("SUPABASE_SERVICE_ROLE_KEY");
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// deno-lint-ignore no-explicit-any
async function allowed(req: Request, db: SupabaseClient<any, any, any>) {
  const cronKey = req.headers.get("x-cron-key");
  if (cronKey) return (await db.rpc("check_cron_key", { p_key: cronKey })).data === true;
  const auth = req.headers.get("authorization");
  if (!auth) return false;
  const asUser = createClient(url, publicKey, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  return (await asUser.rpc("is_admin")).data === true;
}

// Secrets ki shakal ki janch. Value kabhi bahar nahi jati, sirf masla bataya jata hai.
function loginProblem(user: string, pass: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) return "GMAIL_USER mein poora email address nahi hai.";
  if (!/^[a-z]{16}$/i.test(pass)) return "GMAIL_APP_PASSWORD 16 huroof wala Google app password nahi hai.";
  return "Gmail ne login nahi mana. App password isi Gmail account ka hona chahiye.";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Sirf POST" });
  const db = createClient(url, secretKey, { auth: { persistSession: false } });
  if (!(await allowed(req, db))) return reply(403, { error: "Ijazat nahi" });

  const user = env("GMAIL_USER").trim(), pass = env("GMAIL_APP_PASSWORD").replace(/\s/g, "");
  if (!user || !pass) return reply(200, { configured: false, sent: 0, failed: 0, has_user: !!user, has_password: !!pass });

  const body = await req.json().catch(() => ({}));
  const id = Number.isInteger(body.notice_id) ? body.notice_id : null;
  const { data: notices, error } = await db.rpc("claim_notice_emails", { p_id: id });
  if (error) { console.error(error.message); return reply(500, { error: "Notices nahi mile" }); }

  const mail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  let sent = 0, failed = 0;
  for (const n of notices ?? []) {
    let result: Record<string, unknown>;
    try {
      const { fromName, ...message } = buildEmail(n);
      await mail.sendMail({ ...message, from: { name: fromName, address: user }, replyTo: n.sender.email || user });
      result = { email_status: "sent", email_error: "", email_sent_at: new Date().toISOString() };
      sent++;
    } catch (e) {
      const code = (e as { code?: string }).code;
      const why = code === "EAUTH" ? loginProblem(user, pass) : `Email nahi gayi (${code ?? "ERROR"}).`;
      console.error(n.id, code, (e as Error).message);
      result = { email_status: "failed", email_error: why };
      failed++;
    }
    await db.from("notices").update(result).eq("id", n.id);
  }
  mail.close();
  return reply(200, { configured: true, sent, failed });
});
