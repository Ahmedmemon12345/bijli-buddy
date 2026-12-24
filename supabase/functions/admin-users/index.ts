// Admin ke liye: naya user account banana aur user ka password reset karna.
// Aarzi password sirf ek dafa jawab mein jata hai, kahin save ya log nahi hota.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const fromSet = (k: string) => { try { return JSON.parse(env(k)).default ?? ""; } catch { return ""; } };
const url = env("SUPABASE_URL");
const publicKey = fromSet("SUPABASE_PUBLISHABLE_KEYS") || env("SUPABASE_ANON_KEY");
const secretKey = fromSet("SUPABASE_SECRET_KEYS") || env("SUPABASE_SERVICE_ROLE_KEY");
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Milte julte harf (0 O, 1 l I) shamil nahi, taake likhne mein ghalti na ho.
function tempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  while (out.length < 12) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 216) out += letters[n % letters.length]; // 216 = 54 * 4, har harf ka barabar mauqa
  }
  return out.replace(/(.{4})(?=.)/g, "$1-");
}

const FIELDS = ["phone", "address", "city", "disco", "reference_no", "meter_no"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Sirf POST" }, 405);
  const auth = req.headers.get("authorization");
  if (!auth) return reply({ error: "Ijazat nahi" }, 403);
  const asUser = createClient(url, publicKey, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  if ((await asUser.rpc("is_admin")).data !== true) return reply({ error: "Ijazat nahi" }, 403);

  const db = createClient(url, secretKey, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));
  const password = tempPassword();

  if (body.action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const full_name = String(body.full_name ?? "").trim().slice(0, 80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !full_name) return reply({ problem: "Naam aur sahi email likhein." });
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name, must_change_password: true },
    });
    if (error) {
      if (error.code === "email_exists") return reply({ problem: "Is email ka account pehle se hai." });
      console.error("create", error.code);
      return reply({ problem: "Account nahi bana. Thori der baad dobara karein." });
    }
    const details: Record<string, unknown> = {};
    for (const k of FIELDS) if (body[k]) details[k] = String(body[k]).trim().slice(0, 200);
    const load = Number(body.sanctioned_load_kw);
    if (load > 0 && load < 1000) details.sanctioned_load_kw = load;
    const saved = Object.keys(details).length ? await db.from("settings").update(details).eq("user_id", data.user.id) : { error: null };
    if (saved.error) console.error("settings", saved.error.message);
    return reply({ user_id: data.user.id, email, password, details_saved: !saved.error });
  }

  if (body.action === "reset_password") {
    const id = String(body.user_id ?? "");
    const isAdmin = await db.rpc("is_admin_account", { p_user: id });
    if (isAdmin.error) return reply({ problem: "User nahi mila." });
    if (isAdmin.data) return reply({ problem: "Admin ka password yahan se reset nahi hota. Settings mein badlein." });
    const { data, error } = await db.auth.admin.updateUserById(id, { password, user_metadata: { must_change_password: true } });
    if (error) { console.error("reset", error.code); return reply({ problem: "Password reset nahi hua. Dobara karein." }); }
    return reply({ user_id: id, email: data.user.email, password });
  }
  return reply({ error: "Yeh kaam maloom nahi" }, 400);
});
