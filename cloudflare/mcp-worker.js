const PROTOCOL_VERSION = "2025-03-26";
const SERVER = { name: "linh-te-ai-ollama-mcp", version: "0.1.0" };
const TOOLS = [
  { name: "ollama_health", description: "Check whether the configured Ollama server is reachable and responsive.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "ollama_list_models", description: "List model tags installed on the configured Ollama server.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "ollama_pull_model", description: "Download a model into the configured Ollama server. This consumes GPU host disk/network and may take a long time. Requires confirm=true.", inputSchema: { type: "object", properties: { model: { type: "string", minLength: 2, maxLength: 120 }, confirm: { type: "boolean" } }, required: ["model", "confirm"], additionalProperties: false } }
];
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const rpc = (id, result) => json({ jsonrpc: "2.0", id, result });
const fail = (id, code, message) => json({ jsonrpc: "2.0", id, error: { code, message } });
const result = value => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });

function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function upstream(env, path, init = {}) {
  if (!env.OLLAMA_BASE_URL) throw new Error("OLLAMA_BASE_URL_NOT_CONFIGURED");
  const headers = new Headers(init.headers || {});
  if (env.CF_ACCESS_CLIENT_ID) headers.set("CF-Access-Client-Id", env.CF_ACCESS_CLIENT_ID);
  if (env.CF_ACCESS_CLIENT_SECRET) headers.set("CF-Access-Client-Secret", env.CF_ACCESS_CLIENT_SECRET);
  return fetch(new URL(path, env.OLLAMA_BASE_URL), { ...init, headers, signal: AbortSignal.timeout(180000) });
}
async function call(name, args, env) {
  if (name === "ollama_health") {
    const r = await upstream(env, "/api/version", { signal: AbortSignal.timeout(12000) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return result({ ok: true, version: data.version });
  }
  if (name === "ollama_list_models") {
    const r = await upstream(env, "/api/tags", { signal: AbortSignal.timeout(15000) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return result({ models: (data.models || []).map(m => ({ name: m.name, size: m.size, modified_at: m.modified_at })) });
  }
  if (name === "ollama_pull_model") {
    if (args.confirm !== true) throw new Error("Pull not started. Explicit confirm=true is required.");
    const model = String(args.model || "").trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{1,119}$/.test(model)) throw new Error("Invalid model tag.");
    const r = await upstream(env, "/api/pull", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: model, stream: false }), signal: AbortSignal.timeout(180000) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return result({ ok: true, model, response: data });
  }
  throw new Error("Unknown tool");
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true, service: SERVER.name, version: SERVER.version });
    if (request.method !== "POST" || url.pathname !== "/mcp") return json({ error: "POST /mcp required" }, 404);
    if (!equal((request.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""), env.MCP_ACCESS_TOKEN || "")) return json({ error: "Unauthorized" }, 401, { "www-authenticate": "Bearer" });
    let body;
    try { body = await request.json(); } catch { return fail(null, -32700, "Parse error"); }
    const id = body?.id ?? null;
    if (body?.jsonrpc !== "2.0" || typeof body.method !== "string") return fail(id, -32600, "Invalid Request");
    if (body.method === "notifications/initialized" || body.method.startsWith("notifications/")) return new Response(null, { status: 202 });
    if (body.method === "initialize") return rpc(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER });
    if (body.method === "ping") return rpc(id, {});
    if (body.method === "tools/list") return rpc(id, { tools: TOOLS });
    if (body.method === "tools/call") {
      try { return rpc(id, await call(body.params?.name, body.params?.arguments || {}, env)); }
      catch (e) { return rpc(id, { isError: true, content: [{ type: "text", text: e.message || "Tool failed" }] }); }
    }
    return fail(id, -32601, "Method not found");
  }
};
