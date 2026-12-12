// Backend del tracker fuera de claude.ai: Supabase (datos en tiempo real, archivos y sesión)
// y /api/chat (Claude). Ofrece la misma interfaz que window.claude.use("db" | "assets" | "sample"),
// así app.js funciona igual en claude.ai y en Vercel.
(() => {
  if (window.claude?.use) return; // Dentro de claude.ai se usan sus propios servicios.
  const cfg = window.TRACKER_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) return;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
  const COLS = new Set(["tareas", "actas"]);
  const err = (code, message) => Object.assign(new Error(message || code), { code });
  // RLS rechaza la escritura → mismo código que usa app.js para "sin permiso".
  const traducir = (e) => (e?.code === "42501" || /row-level security|permission/i.test(e?.message || "") ? err("invalid_argument", "Sin permiso para editar") : err(e?.code || "error", e?.message));

  // ── db ──────────────────────────────────────────────
  function coleccion(nombre) {
    if (!COLS.has(nombre)) throw err("invalid_argument", "Colección desconocida");
    const doc = (id = crypto.randomUUID()) => ({
      id,
      async set(data) {
        const { error } = await sb.from("docs").upsert({ coleccion: nombre, id, data }, { onConflict: "coleccion,id" });
        if (error) throw traducir(error);
      },
      async delete() {
        const { error } = await sb.from("docs").delete().eq("coleccion", nombre).eq("id", id);
        if (error) throw traducir(error);
      },
    });
    function onSnapshot(cb, onError) {
      const filas = new Map();
      let listo = false;
      const avisar = () => cb({ docs: [...filas.values()].map((f) => ({ id: f.id, data: () => f.data })), metadata: { fromCache: !listo } });
      const canal = sb
        .channel("docs-" + nombre + "-" + Math.random().toString(36).slice(2))
        .on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: "coleccion=eq." + nombre }, (p) => {
          // Los DELETE no respetan el filtro y solo traen la llave primaria (coleccion, id).
          if (p.eventType === "DELETE") { if (p.old.coleccion !== nombre) return; filas.delete(p.old.id); }
          else filas.set(p.new.id, p.new);
          if (listo) avisar();
        })
        .subscribe();
      sb.from("docs").select("id,data").eq("coleccion", nombre).then(({ data, error }) => {
        if (error) { onError?.(traducir(error)); return; }
        for (const f of data) if (!filas.has(f.id)) filas.set(f.id, f);
        listo = true;
        avisar();
      });
      return () => sb.removeChannel(canal);
    }
    return { doc, onSnapshot };
  }
  const db = { collection: coleccion };

  // ── assets (evidencias en archivo) ──────────────────
  const assets = {
    async upload(file) {
      if (!sesion) throw err("not_granted", "Inicia sesión para subir archivos");
      const limpio = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
      const id = `${crypto.randomUUID()}-${limpio}`; // sin "/": se sirve por /_blob/<id>
      const { error } = await sb.storage.from("evidencias").upload(id, file, { contentType: file.type || "application/octet-stream" });
      if (error) throw traducir(error);
      return { id };
    },
  };

  // ── sample (chat con Claude por /api/chat) ──────────
  async function sample(messages, { signal, onText } = {}) {
    if (!sesion) throw err("not_granted", "Inicia sesión para usar el chat");
    const r = await fetch("/api/chat", { method: "POST", signal, headers: { "content-type": "application/json", authorization: "Bearer " + sesion.access_token }, body: JSON.stringify({ messages }) });
    if (!r.ok) throw err(r.status === 401 || r.status === 403 ? "not_granted" : r.status === 429 ? "rate_limited" : "error_" + r.status);
    const lector = r.body.getReader(), dec = new TextDecoder();
    let text = "";
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      onText?.({ text });
    }
    return { text, truncated: false }; // si se corta, /api/chat ya lo avisa al final del texto
  }

  // ── Sesión: ver es público; editar pide entrar con el correo ──
  let sesion = null;
  const pintarSesion = () => {
    const fila = document.querySelector(".top-nav .row");
    if (!fila) return;
    let caja = document.getElementById("sesion");
    if (!caja) { caja = document.createElement("span"); caja.id = "sesion"; caja.className = "sesion"; fila.append(caja); }
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    caja.innerHTML = sesion ? `<span class="muted">${esc(sesion.user.email)}</span> <button type="button" class="btn sm" id="salir">Salir</button>` : '<button type="button" class="btn sm" id="entrar">Entrar para editar</button>';
    caja.querySelector("#salir")?.addEventListener("click", () => sb.auth.signOut());
    caja.querySelector("#entrar")?.addEventListener("click", entrar);
  };
  function entrar() {
    const d = document.createElement("dialog");
    d.innerHTML = '<form method="dialog"><h2>Entrar para editar</h2><p class="muted" style="margin:0">Te enviamos un enlace a tu correo. Solo los correos autorizados pueden editar.</p><label>Correo<input type="email" name="email" required autocomplete="email"></label><div class="acts"><button type="button" class="btn" value="no">Cancelar</button><button class="btn pri" value="si">Enviar enlace</button></div></form>';
    document.body.append(d);
    const f = d.querySelector("form");
    d.querySelector('[value="no"]').addEventListener("click", () => d.close());
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const email = new FormData(f).get("email");
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
      window.APP?.toast(error ? `No se pudo enviar el enlace (${error.message}).` : "Revisa tu correo y abre el enlace.");
      if (!error) d.close();
    });
    d.addEventListener("close", () => d.remove());
    d.showModal();
  }
  sb.auth.getSession().then(({ data }) => { sesion = data.session; pintarSesion(); });
  sb.auth.onAuthStateChange((_e, s) => { sesion = s; pintarSesion(); });
  document.addEventListener("DOMContentLoaded", () => setTimeout(pintarSesion)); // después de que app.js pinte el menú

  const servicios = { db, assets, sample };
  window.claude = { use: async (n) => servicios[n] ?? null };
})();
