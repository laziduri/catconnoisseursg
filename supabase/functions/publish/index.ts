// POST /functions/v1/publish: a team member asks for the website to be rebuilt with the latest word and photo changes.
// It starts the GitHub workflow "Publish from CMS" (.github/workflows/cms-publish.yml).
// Secrets to set (supabase/README.md): GITHUB_TOKEN, GITHUB_REPO
import { cors, env, json, supa, whoIs } from "../_shared/lib.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!env("GITHUB_TOKEN") || !env("GITHUB_REPO")) return json(500, { error: "Publishing is not connected yet (the GitHub settings are missing in Supabase)." });
  const me = await whoIs(req);
  if ("error" in me) return json(me.status, { error: me.error });

  await supa("/rest/v1/cms_publishes", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ requested_by: me.email, status: "queued" }) }).catch(() => {});
  const r = await fetch(`https://api.github.com/repos/${env("GITHUB_REPO")}/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("GITHUB_TOKEN")}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "catconnoisseur-cms" },
    body: JSON.stringify({ event_type: "cms-publish", client_payload: { by: me.email } }),
  });
  if (r.status !== 204) return json(502, { error: "GitHub did not accept the publish request.", detail: (await r.text().catch(() => "")).slice(0, 300) });
  return json(200, { ok: true, message: "Publishing. The website updates in about three minutes." });
});
