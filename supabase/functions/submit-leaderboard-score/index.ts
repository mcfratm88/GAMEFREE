import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = "https://mcfratm88.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function response(status: number, body: Record<string, unknown>, origin: string | null) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (origin === allowedOrigin) {
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin !== allowedOrigin) return new Response("Forbidden", { status: 403 });
    return new Response("ok", { headers: corsHeaders });
  }
  if (origin !== allowedOrigin) return response(403, { error: "Origin non autorizzata" }, origin);
  if (req.method !== "POST") return response(405, { error: "Metodo non consentito" }, origin);
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 2048) return response(413, { error: "Richiesta troppo grande" }, origin);

  let payload: unknown;
  try { payload = await req.json(); }
  catch { return response(400, { error: "JSON non valido" }, origin); }
  if (!payload || typeof payload !== "object") return response(400, { error: "Dati non validi" }, origin);

  const body = payload as Record<string, unknown>;
  const pilotName = typeof body.pilot_name === "string" ? body.pilot_name.trim() : "";
  const score = body.score;
  const wave = body.wave;
  if (!pilotName || pilotName.length > 16 || /[<>\\u0000-\\u001f]/.test(pilotName))
    return response(400, { error: "Nome pilota non valido" }, origin);
  if (!Number.isInteger(score) || (score as number) < 0 || (score as number) > 10_000_000)
    return response(400, { error: "Punteggio non valido" }, origin);
  if (!Number.isInteger(wave) || (wave as number) < 1 || (wave as number) > 999)
    return response(400, { error: "Ondata non valida" }, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return response(500, { error: "Servizio temporaneamente non disponibile" }, origin);

  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip")
    ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (ip === "unknown") return response(400, { error: "Impossibile verificare la richiesta" }, origin);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serviceKey + ":" + ip));
  const ipHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: allowed, error: rateError } = await admin.schema("leaderboard_private")
    .rpc("allow_submission", { p_ip_hash: ipHash });
  if (rateError) {
    console.error("Rate limit check failed", rateError.message);
    return response(503, { error: "Invio temporaneamente non disponibile" }, origin);
  }
  if (allowed !== true) return response(429, { error: "Troppi invii. Riprova tra un minuto." }, origin);

  const { error: insertError } = await admin.from("leaderboard").insert({ pilot_name: pilotName, score, wave });
  if (insertError) {
    console.error("Leaderboard insert failed", insertError.message);
    return response(500, { error: "Impossibile salvare il punteggio" }, origin);
  }
  return response(201, { ok: true }, origin);
});
