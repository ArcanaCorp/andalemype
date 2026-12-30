// The caller cannot choose the target account. Verify the bearer with Supabase Auth.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store"
};
const reply = (status: number, data: object) => Response.json(data, {status, headers: cors});
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, {headers:cors});
  if (req.method !== "POST") return reply(405, {error:"method_not_allowed"});
  const authorization = req.headers.get("authorization") ?? "";
  if (!/^Bearer [^ ]+$/i.test(authorization)) return reply(401, {error:"authentication_required"});
  const input = await req.json().catch(()=>null);
  if (input?.confirmation !== "ELIMINAR" || typeof input?.account !== "string")
    return reply(400, {error:"confirmation_required"});
  const base = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  try {
    const verified = await fetch(base + "/auth/v1/user", {
      headers:{authorization,apikey:Deno.env.get("SUPABASE_ANON_KEY")!}, signal:AbortSignal.timeout(8000)
    });
    if (!verified.ok) return reply(401, {error:"authentication_required"});
    const user = await verified.json();
    if (!user.id || user.is_anonymous || user.id !== input.account)
      return reply(403, {error:"wrong_account"});
    const headers = {apikey:key,Authorization:"Bearer " + key,"Content-Type":"application/json"};
    const guard = await fetch(base + "/rest/v1/rpc/mype_can_delete_account", {
      method:"POST",headers,body:JSON.stringify({actor:user.id}),signal:AbortSignal.timeout(8000)
    });
    if (!guard.ok) return reply(503,{error:"check_failed"});
    if (await guard.json() !== true) return reply(409,{error:"transfer_required"});
    const response = await fetch(base + "/auth/v1/admin/users/" + encodeURIComponent(user.id), {
      method:"DELETE",headers,signal:AbortSignal.timeout(15000)
    });
    if (!response.ok) return reply(409,{error:"deletion_failed"});
    return reply(200,{deleted:true});
  } catch {
    return reply(503,{error:"unavailable"});
  }
});
