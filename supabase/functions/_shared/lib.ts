// Shared helpers for the two server functions. They run in Supabase (Edge Functions), which already provides
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. Nothing secret is ever sent to the browser.
export const env = (n: string) => Deno.env.get(n) ?? "";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

// Supabase REST with the service key (server side only)
export const supa = async (path: string, opts: RequestInit = {}) => {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}${path}`, {
    ...opts,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...((opts.headers as Record<string, string>) || {}) },
  });
  const text = await r.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch (_e) { data = text; }
  return { ok: r.ok, status: r.status, data };
};

// Who is calling, and what role do they have?
export const whoIs = async (req: Request) => {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Please sign in.", status: 401 } as const;
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: `Bearer ${token}` } });
  if (!r.ok) return { error: "Your session has expired. Please sign in again.", status: 401 } as const;
  const user = await r.json();
  const email = String(user.email || "").toLowerCase();
  const row = await supa(`/rest/v1/cms_users?select=email,name,role&email=ilike.${encodeURIComponent(email)}`);
  const me = Array.isArray(row.data) && row.data[0];
  if (!me) return { error: `${email} is not an approved editor.`, status: 403 } as const;
  return { email, role: me.role as string, name: me.name as string, userId: user.id as string };
};
