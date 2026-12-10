// SprawdźKurs: zapisy na piątkowe zestawienie „Kursy na weekend po podatku” (szkic do akceptacji, 10.12.2026).
// Akcje (zawsze POST z sprawdzkurs.pl, nigdy GET z linku: skanery poczty nie potwierdzą zapisu za gracza):
//   {a:'zapisz', email, zrodlo, zgoda:true, wiek:true}  -> mail z linkiem do potwierdzenia
//   {a:'potwierdz', t}                                    -> adres trafia na listę
//   {a:'wypisz', t}                                       -> adres usunięty (email = null)
//   {a:'przerwa', t}                                      -> 30 dni bez maili
// Sekrety funkcji: RESEND_API_KEY, ZEST_FROM (np. "SprawdźKurs <zestawienie@sprawdzkurs.pl>").
// SUPABASE_URL i SUPABASE_SERVICE_ROLE_KEY dostarcza Supabase.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const ZGODA = "z1-2026-12-10";
const STRONA = "https://sprawdzkurs.pl";
const ORIGINS = new Set(["https://sprawdzkurs.pl", "https://www.sprawdzkurs.pl"]);
const ZRODLA = new Set(["kupon", "strona", "raport", "zaawansowany"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && ORIGINS.has(origin) ? origin : STRONA,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization",
    "Vary": "Origin",
  };
}
function json(o: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(o), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}

async function wyslijPotwierdzenie(email: string, token: string) {
  const link = `${STRONA}/zestawienie.html?a=potwierdz&t=${token}`;
  const tekst = [
    "Dzień dobry,",
    "",
    "ktoś (mamy nadzieję, że Ty) zapisał ten adres na piątkowe zestawienie SprawdźKurs „Kursy na weekend po podatku”.",
    "Żeby je dostawać, potwierdź zapis:",
    link,
    "",
    "Jeśli to nie Ty, zignoruj tę wiadomość. Bez potwierdzenia usuniemy adres po 7 dniach.",
    "",
    "Co piątek o 12:00 jeden mail: mecze weekendu z największą różnicą wypłaty między legalnymi bukmacherami. Bez typów.",
    "",
    "18+. Hazard może uzależniać. Pomoc: kcpu.gov.pl",
    "SprawdźKurs · Daniel Giza · kontakt@sprawdzkurs.pl",
  ].join("\n");
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;color:#0f172a;max-width:520px">
<p>Dzień dobry,</p>
<p>ktoś (mamy nadzieję, że Ty) zapisał ten adres na piątkowe zestawienie SprawdźKurs <b>„Kursy na weekend po podatku”</b>.</p>
<p><a href="${link}" style="display:inline-block;background:#facc15;color:#0b1220;font-weight:800;padding:12px 18px;border-radius:10px;text-decoration:none">Potwierdzam zapis</a></p>
<p style="color:#475569;font-size:14px">Jeśli to nie Ty, zignoruj tę wiadomość. Bez potwierdzenia usuniemy adres po 7 dniach.</p>
<p style="color:#475569;font-size:14px">Co piątek o 12:00 jeden mail: mecze weekendu z największą różnicą wypłaty między legalnymi bukmacherami. Bez typów.</p>
<p style="color:#475569;font-size:12px">18+. Hazard może uzależniać. Pomoc: kcpu.gov.pl<br>SprawdźKurs · Daniel Giza · kontakt@sprawdzkurs.pl</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: Deno.env.get("ZEST_FROM") ?? "SprawdźKurs <zestawienie@sprawdzkurs.pl>",
      to: [email],
      subject: "Potwierdź zapis na „Kursy na weekend po podatku”",
      text: tekst,
      html,
    }),
  });
  if (!r.ok) throw new Error("resend " + r.status);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (req.method !== "POST") return json({ s: "blad" }, 405, origin);
  if (!origin || !ORIGINS.has(origin)) return json({ s: "blad" }, 403, origin);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ s: "blad" }, 400, origin); }
  const a = String(b.a ?? "");

  if (a === "zapisz") {
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 200) return json({ s: "zly_email" }, 400, origin);
    if (b.zgoda !== true || b.wiek !== true) return json({ s: "zgody" }, 400, origin);
    const zrodlo = ZRODLA.has(String(b.zrodlo)) ? String(b.zrodlo) : "strona";
    const { data, error } = await db.rpc("zest_zapisz", { p_email: email, p_zrodlo: zrodlo, p_zgoda: ZGODA });
    if (error || !data) return json({ s: "blad" }, 500, origin);
    if (data.s !== "wyslij") return json({ s: data.s }, data.s === "pozniej" ? 429 : 200, origin);
    try { await wyslijPotwierdzenie(email, data.t); } catch { return json({ s: "blad_maila" }, 502, origin); }
    return json({ s: "wyslano" }, 200, origin);
  }

  const t = String(b.t ?? "");
  if (!UUID.test(t) || !["potwierdz", "wypisz", "przerwa"].includes(a)) return json({ s: "zly_link" }, 400, origin);
  const { data, error } = await db.rpc("zest_token", { p_a: a, p_t: t });
  if (error) return json({ s: "blad" }, 500, origin);
  return json({ s: data }, data === "brak" ? 404 : 200, origin);
  return json({ s: "blad" }, 400, origin);
});
