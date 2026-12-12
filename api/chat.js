// Chat "Realizar con Claude" del tracker en Vercel. Solo para editores autorizados
// (la misma lista que puede editar en Supabase), así nadie más gasta la API key.
// Devuelve la respuesta como texto plano en streaming.
const MAX_MENSAJES = 40;
const MAX_CARACTERES = 60000;

async function esEditor(token) {
  try {
    const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/es_editor`, {
      method: "POST",
      headers: { apikey: process.env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: "{}",
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false; // ante cualquier falla, no se deja pasar
  }
}

export async function POST(request) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return new Response("Falta la sesión", { status: 401 });
  if (!(await esEditor(token))) return new Response("Sin permiso", { status: 403 });

  let messages;
  try { ({ messages } = await request.json()); } catch { return new Response("JSON inválido", { status: 400 }); }
  const validos = Array.isArray(messages) && messages.length > 0 && messages.length <= MAX_MENSAJES &&
    messages.every((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string") &&
    messages.reduce((a, m) => a + m.content.length, 0) <= MAX_CARACTERES;
  if (!validos) return new Response("Mensajes inválidos", { status: 400 });

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: request.signal,
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.CHAT_MODEL || "claude-sonnet-5-5", max_tokens: 4096, stream: true, messages }),
  });
  if (!r.ok) return new Response("Error de Claude", { status: r.status === 429 ? 429 : 502 });

  // SSE de Anthropic → solo el texto.
  const enc = new TextEncoder(), dec = new TextDecoder();
  let resto = "";
  const texto = new TransformStream({
    transform(trozo, ctl) {
      resto += dec.decode(trozo, { stream: true });
      const lineas = resto.split("\n");
      resto = lineas.pop();
      for (const l of lineas) {
        if (!l.startsWith("data:")) continue;
        let ev;
        try { ev = JSON.parse(l.slice(5)); } catch { continue; }
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") ctl.enqueue(enc.encode(ev.delta.text));
        if (ev.type === "message_delta" && ev.delta?.stop_reason === "max_tokens") ctl.enqueue(enc.encode("\n\n(respuesta cortada)"));
      }
    },
  });
  return new Response(r.body.pipeThrough(texto), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
