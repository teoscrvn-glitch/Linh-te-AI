const VERSION = "0.2.0";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}
function bearer(value) { return value ? `Bearer ${value}` : ""; }

async function ollamaFetch(env, path, init = {}) {
  if (!env.OLLAMA_BASE_URL) throw new Error("OLLAMA_BASE_URL_NOT_CONFIGURED");
  const url = new URL(path, env.OLLAMA_BASE_URL);
  const headers = new Headers(init.headers || {});
  if (env.CF_ACCESS_CLIENT_ID) headers.set("CF-Access-Client-Id", env.CF_ACCESS_CLIENT_ID);
  if (env.CF_ACCESS_CLIENT_SECRET) headers.set("CF-Access-Client-Secret", env.CF_ACCESS_CLIENT_SECRET);
  if (env.OLLAMA_PROXY_TOKEN) headers.set("Authorization", bearer(env.OLLAMA_PROXY_TOKEN));
  return fetch(url, { ...init, headers, signal: init.signal || AbortSignal.timeout(180000) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "linh-te-ai-edge", version: VERSION, runtime: "cloudflare-workers" });
    }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": url.origin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin"
    }});
    if (url.pathname === "/api/models" && request.method === "GET") {
      try {
        const upstream = await ollamaFetch(env, "/api/tags", { method: "GET", signal: AbortSignal.timeout(15000) });
        const data = await upstream.json();
        if (!upstream.ok) return json({ error: data.error || "Ollama request failed" }, upstream.status);
        return json({ models: data.models || [], defaultModel: env.OLLAMA_MODEL || "qwen2.5-coder:7b" });
      } catch (error) {
        return json({ error: "Cannot reach the configured Ollama endpoint", detail: error.message }, 503);
      }
    }
    if (url.pathname === "/api/chat" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
      if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 50) {
        return json({ error: "messages must be an array containing 1 to 50 messages" }, 400);
      }
      const messages = body.messages.map(item => ({
        role: ["system", "user", "assistant"].includes(item?.role) ? item.role : "user",
        content: String(item?.content || "").slice(0, 20000)
      }));
      const model = String(body.model || env.OLLAMA_MODEL || "qwen2.5-coder:7b").slice(0, 120);
      try {
        const upstream = await ollamaFetch(env, "/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ model, messages, stream: false }),
          signal: AbortSignal.timeout(180000)
        });
        const data = await upstream.json();
        if (!upstream.ok) return json({ error: data.error || "Ollama request failed" }, upstream.status);
        return json({ message: data.message, model, done: data.done });
      } catch (error) {
        return json({ error: "AI request failed", detail: error.message }, 502);
      }
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return json({ error: "Not found" }, 404);
  }
};
