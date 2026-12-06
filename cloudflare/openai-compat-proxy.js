const VERSION = "0.1.0";
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function constantTimeEqual(a, b) {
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
  return fetch(new URL(path, env.OLLAMA_BASE_URL), { ...init, headers, signal: init.signal || AbortSignal.timeout(180000) });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true, service: "linh-te-ai-openai-proxy", version: VERSION });
    if (request.method !== "POST" || url.pathname !== "/v1/chat/completions") return json({ error: { message: "POST /v1/chat/completions required" } }, 404);
    const auth = request.headers.get("authorization") || "";
    const key = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!constantTimeEqual(key, env.PROXY_API_KEY || "")) return json({ error: { message: "Unauthorized" } }, 401);
    let body;
    try { body = await request.json(); } catch { return json({ error: { message: "Invalid JSON" } }, 400); }
    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 60) return json({ error: { message: "messages must contain 1 to 60 entries" } }, 400);
    const payload = {
      model: String(body.model || env.OLLAMA_MODEL || "qwen2.5-coder:7b").slice(0, 120),
      messages: body.messages.map(m => ({ role: ["system", "user", "assistant"].includes(m?.role) ? m.role : "user", content: String(m?.content || "").slice(0, 20000) })),
      stream: false,
      options: { temperature: Number.isFinite(body.temperature) ? Math.max(0, Math.min(2, body.temperature)) : 0.25 }
    };
    try {
      const response = await upstream(env, "/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const text = await response.text();
      return new Response(text, { status: response.status, headers: { "content-type": response.headers.get("content-type") || "application/json", "cache-control": "no-store" } });
    } catch (error) {
      return json({ error: { message: "Ollama upstream unavailable", detail: error.message } }, 502);
    }
  }
};
