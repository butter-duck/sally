// Saves one survey response. Browsers can't write to the responses table
// themselves (supabase/lockdown/3-server-only-inserts.sql), so every
// submission comes through here, where the Turnstile bot check is verified
// with the secret key before anything is saved.
//
// Needs two environment variables in Vercel:
//   TURNSTILE_SECRET_KEY       the secret key of the Turnstile widget
//   SUPABASE_SERVICE_ROLE_KEY  a Supabase secret key; it bypasses row-level
//                              security, so it must never reach the browser

import { emailProblem } from "../src/workEmail.js";

const SUPABASE_URL = "https://zpuewrcmqptccvfhgmgm.supabase.co";
// genToken() in src/App.jsx: 8 random base-36 characters plus the time.
const ID_PATTERN = /^[0-9a-z]{8,24}$/;
// A real response is a few KB; this only stops someone stuffing the table.
const MAX_RESPONSE_CHARS = 20000;

const UNAVAILABLE = "The survey isn't accepting answers right now. Please try again later.";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!turnstileSecret || !supabaseKey) {
    console.error("submit: TURNSTILE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY is not set");
    return res.status(500).json({ error: UNAVAILABLE });
  }

  let body;
  try { body = req.body; } catch { body = null; }
  const { response, turnstileToken } = body || {};

  if (!response || typeof response !== "object" || Array.isArray(response)
      || typeof response.id !== "string" || !ID_PATTERN.test(response.id)
      || JSON.stringify(response).length > MAX_RESPONSE_CHARS) {
    return res.status(400).json({ error: "Your answers couldn't be read. Please reload the page and try again." });
  }
  const email = typeof response.q12Email === "string" ? response.q12Email : "";
  const problem = emailProblem(email);
  if (problem) return res.status(400).json({ error: problem });

  if (typeof turnstileToken !== "string" || !turnstileToken || turnstileToken.length > 2048
      || !(await passedBotCheck(turnstileToken, turnstileSecret, req.headers["x-real-ip"]))) {
    return res.status(403).json({ error: "We couldn't confirm you're not a bot. Please try submitting again." });
  }

  // Newer Supabase secret keys (sb_secret_…) go in apikey alone; the legacy
  // service_role key is a JWT and must also be sent as the bearer token.
  const headers = { apikey: supabaseKey, "Content-Type": "application/json", Prefer: "return=minimal" };
  if (supabaseKey.startsWith("eyJ")) headers.Authorization = "Bearer " + supabaseKey;

  const saved = await fetch(SUPABASE_URL + "/rest/v1/responses", {
    method: "POST",
    headers,
    body: JSON.stringify({ id: response.id, data: { ...response, q12Email: email.trim() } }),
  });
  // 409 means this id is already saved: a retry of a submission that went
  // through, so the respondent's answers are in either way.
  if (!saved.ok && saved.status !== 409) {
    console.error("submit: insert failed", saved.status, await saved.text());
    return res.status(500).json({ error: UNAVAILABLE });
  }
  return res.status(200).json({ ok: true });
}

// Cloudflare accepts each token once, within five minutes of issue.
async function passedBotCheck(token, secret, ip) {
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const outcome = await r.json();
    if (!outcome.success) console.warn("submit: bot check failed", outcome["error-codes"]);
    return outcome.success === true;
  } catch (e) {
    console.error("submit: couldn't reach Turnstile", e);
    return false;
  }
}
