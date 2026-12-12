// Centro del proyecto PaguroERP: menú por categorías, datos compartidos (db) y formularios.
window.APP = (() => {
  const CATS = [
    { n: "Inicio", p: [["index.html", "Resumen"]] },
    { n: "Gestión", p: [["tareas.html", "Tareas"], ["gantt.html", "Gantt"], ["calendario.html", "Calendario"], ["actas.html", "Actas"]] },
    { n: "Planeación", p: [["hoja-de-ruta.html", "Hoja de ruta"], ["estado.html", "Estado actual"]] },
    { n: "Producto", p: [["casos-de-uso.html", "Casos de uso"], ["customer-journey.html", "Customer journey"]] },
    { n: "Técnica", p: [["arquitectura.html", "Arquitectura"], ["devops.html", "DevOps"], ["calidad.html", "Calidad"]] },
    { n: "Marca y docs", p: [["branding.html", "Branding"], ["documentacion.html", "Documentación"]] },
  ];
  const GUIA = [["porque", "Por qué se hace", "El problema que resuelve y su lugar en el proyecto."], ["pasos", "Cómo hacerla", "Pasos sugeridos, archivos y comandos."], ["fundamentos", "Fundamentos", "Conceptos de programación que conviene entender antes."], ["entrega", "Se da por terminada cuando", "Criterios de aceptación y evidencias a adjuntar."]];
  const PRESUPUESTO_TOTAL = 800000; // COP para el programador, repartido entre las subtareas.
  const VERSIONES = ["V1.0.1", "V1.1", "V1.4a", "V1.2", "V1.3", "V1.4b", "V2", "V3", "V4", "General"];
  const ESTADOS = { pendiente: ["Pendiente", ""], en_curso: ["En curso", "t-acc"], bloqueada: ["Bloqueada", "t-bad"], hecha: ["Hecha", "t-ok"] };
  const PRIOS = { alta: ["Alta", "t-bad"], media: ["Media", "t-warn"], baja: ["Baja", ""] };
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hoy = () => ymd(new Date());
  const fecha = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
  const esFecha = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
  const fmt = (s) => (esFecha(s) ? `${fecha(s).getDate()} ${MES[fecha(s).getMonth()]} ${String(fecha(s).getFullYear()).slice(2)}` : "—");
  const dias = (a, b) => Math.round((fecha(b) - fecha(a)) / 86400000);
  const urlSegura = (u) => /^https:\/\/[^\s]+$/i.test(String(u || "")) ? String(u) : "";
  const chipEstado = (e) => { const [n, c] = ESTADOS[e] || ESTADOS.pendiente; return `<span class="tag ${c}">${n}</span>`; };
  const chipPrio = (p) => { const [n, c] = PRIOS[p] || PRIOS.media; return `<span class="tag ${c}">${n}</span>`; };
  const vencida = (t) => esFecha(t.fin) && t.fin < hoy() && t.estado !== "hecha";

  // ── Menú ─────────────────────────────────────────────
  function menu() {
    const actual = document.body.dataset.page || "index.html";
    const cat = CATS.find((c) => c.p.some(([f]) => f === actual)) || CATS[0];
    const top = document.createElement("header");
    top.innerHTML = `<nav class="top-nav" aria-label="Categorías"><div class="row"><a class="brand" href="index.html">PaguroERP <span>· centro del proyecto</span></a>${CATS.map((c) => `<a class="cat" href="${c.p[0][0]}" ${c === cat ? 'aria-current="page"' : ""}>${c.n}</a>`).join("")}</div></nav>${cat.p.length > 1 ? `<nav class="sub" aria-label="${cat.n}"><div class="row">${cat.p.map(([f, n]) => `<a href="${f}" ${f === actual ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</div></nav>` : ""}<div style="padding:0 max(5vw,16px)"><div class="banner" id="banner" role="status"></div></div>`;
    document.body.prepend(top);
    const t = document.createElement("div"); t.className = "toast"; t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t);
  }
  const banner = (m) => { const b = document.getElementById("banner"); if (b) b.textContent = m; };
  let toastT;
  const toast = (m) => { const t = document.getElementById("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); };

  // ── Datos ────────────────────────────────────────────
  const st = { tareas: [], actas: [], listo: {}, db: null, sinDb: false };
  const subs = [];
  const emit = () => subs.forEach((f) => f(st));
  const alCambiar = (f) => { subs.push(f); f(st); };

  async function conectar(cols) {
    banner("Cargando datos del tracker…");
    const timer = setTimeout(() => banner("Los datos aún no responden. Revisa la conexión o abre la página con tu sesión de Claude iniciada."), 10000);
    let db = null;
    try { db = await window.claude?.use?.("db"); } catch { db = null; }
    if (!db) { clearTimeout(timer); st.sinDb = true; banner("Esta vista no está conectada a los datos del tracker. Ábrela desde claude.ai con tu sesión iniciada para ver y editar tareas."); emit(); return; }
    st.db = db;
    let pend = cols.length;
    for (const c of cols) {
      db.collection(c).onSnapshot(
        (s) => {
          st[c] = s.docs.map((d) => ({ ...d.data(), id: d.id }));
          st.listo[c] = true;
          if (!s.metadata.fromCache && --pend <= 0) { clearTimeout(timer); banner(""); }
          emit();
        },
        (e) => { clearTimeout(timer); banner(`No se pudieron leer los datos (${e.code}).`); },
      );
    }
  }
  const errTxt = (e) => (e?.code === "invalid_argument" ? "No tienes permiso para editar, o un dato no es válido." : e?.code === "quota_exceeded" ? "La base de datos del tracker está llena." : `No se pudo guardar (${e?.code || "error"}).`);
  async function guardar(col, id, data) {
    if (!st.db) { toast("Sin conexión a los datos."); return null; }
    try { const ref = id ? st.db.collection(col).doc(id) : st.db.collection(col).doc(); await ref.set(data); toast("Guardado"); return ref.id; }
    catch (e) { toast(errTxt(e)); return null; }
  }
  async function borrar(col, id) {
    if (!st.db) return;
    try {
      if (col === "tareas") for (const s of st.tareas.filter((t) => t.padre === id)) await st.db.collection(col).doc(s.id).delete();
      await st.db.collection(col).doc(id).delete(); toast("Eliminado");
    } catch (e) { toast(errTxt(e)); }
  }
  const limpiarEvidencias = (l) => (Array.isArray(l) ? l : []).filter((e) => e && (e.url || e.asset)).slice(0, 40).map((e) => ({ tipo: e.tipo === "archivo" ? "archivo" : "enlace", nombre: String(e.nombre || "").slice(0, 140), url: String(e.url || ""), asset: e.asset || null, fecha: e.fecha || hoy() }));
  // Valor de una tarea: la suma de sus subtareas si las tiene; si no, su propio presupuesto.
  const valor = (t, todas = st.tareas) => { const s = todas.filter((x) => x.padre === t.id); return s.length ? s.reduce((a, x) => a + (Number(x.presupuesto) || 0), 0) : Number(t.presupuesto) || 0; };
  const cop = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO");
  const evUrl = (e) => (e.asset ? "/_blob/" + encodeURIComponent(e.asset) : urlSegura(e.url));
  const limpiarTarea = (t) => ({ titulo: t.titulo || "", descripcion: t.descripcion || "", responsable: t.responsable || "", version: t.version || "General", padre: t.padre || null, inicio: t.inicio || "", fin: t.fin || "", prioridad: t.prioridad || "media", estado: t.estado || "pendiente", orden: Number(t.orden) || 0, presupuesto: Math.max(0, Math.round(Number(t.presupuesto) || 0)), evidencias: limpiarEvidencias(t.evidencias), guia: Object.fromEntries(GUIA.map(([k]) => [k, String(t.guia?.[k] || "").slice(0, 6000)])) });
  const cambiarEstado = (t, estado) => guardar("tareas", t.id, { ...limpiarTarea(t), estado });

  // Estructura: principales con sus subtareas.
  function arbol(tareas) {
    const ids = new Set(tareas.map((t) => t.id));
    const ord = (a, b) => (a.orden || 0) - (b.orden || 0) || String(a.inicio || "9").localeCompare(String(b.inicio || "9")) || a.titulo.localeCompare(b.titulo);
    const prin = tareas.filter((t) => !t.padre || !ids.has(t.padre)).sort(ord);
    return prin.map((p) => ({ ...p, subs: tareas.filter((t) => t.padre === p.id).sort(ord) }));
  }
  const avance = (p) => (p.subs?.length ? Math.round((p.subs.filter((s) => s.estado === "hecha").length / p.subs.length) * 100) : p.estado === "hecha" ? 100 : 0);

  // ── Diálogos ─────────────────────────────────────────
  let dlg;
  function abrir(html, onSubmit) {
    if (!dlg) { dlg = document.createElement("dialog"); document.body.append(dlg); }
    dlg.innerHTML = html;
    const f = dlg.querySelector("form");
    f.addEventListener("submit", async (ev) => { ev.preventDefault(); const ok = await onSubmit(new FormData(f), ev.submitter?.value); if (ok !== false) dlg.close(); });
    dlg.querySelectorAll("[data-cerrar]").forEach((b) => b.addEventListener("click", () => dlg.close()));
    if (!dlg.open) dlg.showModal();
    return dlg;
  }
  function confirmar(msg) {
    return new Promise((res) => {
      abrir(`<form><h2>¿Seguro?</h2><p>${esc(msg)}</p><div class="acts"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn pri" value="si">Eliminar</button></div></form>`, () => { res(true); });
      dlg.addEventListener("close", () => res(false), { once: true });
    });
  }
  const opts = (obj, sel) => Object.entries(obj).map(([k, [n]]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${n}</option>`).join("");

  function formTarea(t = {}) {
    const nueva = !t.id;
    const principales = arbol(st.tareas).filter((p) => p.id !== t.id);
    const responsables = [...new Set(st.tareas.map((x) => x.responsable).filter(Boolean))];
    const esPrincipal = !nueva && st.tareas.some((x) => x.padre === t.id);
    abrir(`<form>
      <h2>${nueva ? (t.padre ? "Nueva subtarea" : "Nueva tarea") : "Editar tarea"}</h2>
      <label>Título<input name="titulo" required maxlength="140" value="${esc(t.titulo)}"></label>
      <label>Descripción<textarea name="descripcion" maxlength="4000">${esc(t.descripcion)}</textarea></label>
      <div class="f2">
        <label>Responsable<input name="responsable" list="lista-resp" maxlength="80" value="${esc(t.responsable)}"><datalist id="lista-resp">${responsables.map((r) => `<option value="${esc(r)}">`).join("")}</datalist></label>
        <label>Versión<select name="version">${VERSIONES.map((v) => `<option ${v === (t.version || "General") ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Inicio<input type="date" name="inicio" value="${esc(t.inicio)}"></label>
        <label>Fecha límite<input type="date" name="fin" value="${esc(t.fin)}"></label>
        <label>Prioridad<select name="prioridad">${opts(PRIOS, t.prioridad || "media")}</select></label>
        <label>Estado<select name="estado">${opts(ESTADOS, t.estado || "pendiente")}</select></label>
      </div>
      <label>Valor de la tarea (COP)${esPrincipal ? ` <span class="muted">· suma de subtareas: ${cop(valor(t))}</span>` : ""}<input type="number" name="presupuesto" min="0" step="1000" inputmode="numeric" value="${esPrincipal ? "" : esc(t.presupuesto || "")}" ${esPrincipal ? 'disabled placeholder="Se calcula con las subtareas"' : 'placeholder="0"'}></label>
      <details class="guia-ed" ${GUIA.some(([k]) => t.guia?.[k]) ? "" : "open"}><summary>Guía para el programador</summary>${GUIA.map(([k, n, ph]) => `<label>${n}<textarea name="g_${k}" maxlength="6000" placeholder="${esc(ph)}">${esc(t.guia?.[k])}</textarea></label>`).join("")}</details>
      <fieldset class="ev"><legend>Evidencias y entregables</legend><ul id="ev-lista"></ul>
        <div class="ev-add"><input id="ev-nombre" maxlength="140" placeholder="Nombre (ej. PR #12, informe)" aria-label="Nombre de la evidencia"><input id="ev-url" type="url" placeholder="https://" aria-label="Enlace"><button type="button" class="btn sm" id="ev-enlace">Agregar enlace</button></div>
        <div class="ev-add" id="ev-subir" hidden><input type="file" id="ev-archivo" aria-label="Archivo"><button type="button" class="btn sm" id="ev-archivo-btn">Subir archivo</button></div>
        <p class="muted" style="margin:0;font-size:13px">Las evidencias se guardan al pulsar «Guardar».</p></fieldset>
      <label>Tarea principal<select name="padre" ${esPrincipal ? "disabled" : ""}><option value="">— Ninguna: es una tarea principal</option>${principales.map((p) => `<option value="${esc(p.id)}" ${p.id === t.padre ? "selected" : ""}>${esc(p.version)} · ${esc(p.titulo)}</option>`).join("")}</select></label>
      ${esPrincipal ? '<p class="muted" style="margin:0">Tiene subtareas, así que se mantiene como tarea principal.</p>' : ""}
      <div class="acts">${nueva ? "" : '<button class="btn bad left" value="borrar" formnovalidate>Eliminar</button>'}${!nueva && !t.padre ? '<button class="btn" value="sub" formnovalidate>Agregar subtarea</button>' : ""}${nueva ? "" : '<button class="btn claude" value="claude" formnovalidate>Realizar con Claude</button>'}<button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn pri" value="ok">Guardar</button></div>
    </form>`, async (fd, accion) => {
      if (accion === "claude") { setTimeout(() => conClaude(t), 0); return; }
      if (accion === "borrar") { const ok = await confirmar(esPrincipal ? "Se eliminarán la tarea y sus subtareas." : "Se eliminará la tarea."); if (ok) await borrar("tareas", t.id); return; }
      if (accion === "sub") { setTimeout(() => formTarea({ padre: t.id, version: t.version, responsable: t.responsable, inicio: t.inicio, fin: t.fin }), 0); return; }
      const d = Object.fromEntries(fd.entries());
      if (d.inicio && d.fin && d.fin < d.inicio) { toast("La fecha límite no puede ser anterior al inicio."); return false; }
      await guardar("tareas", t.id, limpiarTarea({ ...t, ...d, presupuesto: esPrincipal ? 0 : d.presupuesto, evidencias: ev, guia: Object.fromEntries(GUIA.map(([k]) => [k, d["g_" + k] || ""])), padre: esPrincipal ? null : d.padre || null }));
    });
    // Evidencias: lista local que se guarda con la tarea.
    const ev = limpiarEvidencias(t.evidencias);
    const lista = dlg.querySelector("#ev-lista");
    const pintar = () => { lista.innerHTML = ev.length ? ev.map((e, i) => { const u = evUrl(e); return `<li><span class="tag">${e.tipo === "archivo" ? "Archivo" : "Enlace"}</span>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(e.nombre || u)}</a>` : esc(e.nombre)}<span class="muted">${fmt(e.fecha)}</span><button type="button" class="tog" data-quitar="${i}" aria-label="Quitar evidencia">✕</button></li>`; }).join("") : '<li class="muted">Sin evidencias todavía.</li>'; };
    pintar();
    lista.addEventListener("click", (e) => { const b = e.target.closest("[data-quitar]"); if (b) { ev.splice(Number(b.dataset.quitar), 1); pintar(); } });
    dlg.querySelector("#ev-enlace").addEventListener("click", () => {
      const u = dlg.querySelector("#ev-url").value.trim(), n = dlg.querySelector("#ev-nombre").value.trim();
      if (!urlSegura(u)) { toast("El enlace debe empezar por https://"); return; }
      ev.push({ tipo: "enlace", nombre: n || u, url: u, fecha: hoy() }); dlg.querySelector("#ev-url").value = ""; dlg.querySelector("#ev-nombre").value = ""; pintar();
    });
    assetsNs().then((as) => {
      if (!as || !dlg.querySelector("#ev-subir")) return;
      dlg.querySelector("#ev-subir").hidden = false;
      dlg.querySelector("#ev-archivo-btn").addEventListener("click", async (e) => {
        const f = dlg.querySelector("#ev-archivo").files[0]; if (!f) { toast("Elige un archivo."); return; }
        const b = e.currentTarget; b.disabled = true; b.textContent = "Subiendo…";
        try { const r = await as.upload(f); ev.push({ tipo: "archivo", nombre: (dlg.querySelector("#ev-nombre").value.trim() || f.name).slice(0, 140), asset: r.id, url: "", fecha: hoy() }); dlg.querySelector("#ev-archivo").value = ""; pintar(); }
        catch (err) { toast(err?.message ? `No se pudo subir: ${err.message}` : "No se pudo subir el archivo (tipo no admitido o sin permiso)."); }
        b.disabled = false; b.textContent = "Subir archivo";
      });
    });
  }
  // ── Vista de lectura: la tarea con su guía ───────────
  function verTarea(t) {
    const subs = st.tareas.filter((x) => x.padre === t.id);
    const padre = st.tareas.find((x) => x.id === t.padre);
    const ev = limpiarEvidencias(t.evidencias);
    const secc = GUIA.filter(([k]) => t.guia?.[k]).map(([k, n]) => `<section class="g-s"><h3>${n}</h3><div class="g-t">${esc(t.guia[k])}</div></section>`).join("");
    abrir(`<form class="vt">
      <p class="muted" style="margin:0">${esc(t.version)}${padre ? " · " + esc(padre.titulo) : ""}</p>
      <h2>${esc(t.titulo)}</h2>
      <div class="vt-meta">${chipEstado(t.estado)} ${chipPrio(t.prioridad)}<span>${esc(t.responsable) || "Sin asignar"}</span><span>${fmt(t.inicio)} → ${fmt(t.fin)}</span><b>${cop(valor(t))}</b></div>
      ${t.descripcion ? `<p class="g-t" style="margin:0">${esc(t.descripcion)}</p>` : ""}
      ${secc || '<p class="muted" style="margin:0">Esta tarea aún no tiene guía. Agrégala con «Editar».</p>'}
      ${subs.length ? `<section class="g-s"><h3>Subtareas</h3><ul class="vt-subs">${subs.map((x) => `<li><button type="button" class="lnk" data-ver="${esc(x.id)}">${esc(x.titulo)}</button> ${chipEstado(x.estado)} <span class="muted">${cop(valor(x))}</span></li>`).join("")}</ul></section>` : ""}
      <section class="g-s"><h3>Evidencias y entregables</h3>${ev.length ? `<ul class="vt-subs">${ev.map((e) => { const u = evUrl(e); return `<li><span class="tag">${e.tipo === "archivo" ? "Archivo" : "Enlace"}</span> ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(e.nombre || u)}</a>` : esc(e.nombre)}</li>`; }).join("")}</ul>` : '<p class="muted" style="margin:0">Sin evidencias todavía.</p>'}</section>
      <div class="acts"><button class="btn left" value="editar">Editar</button><button type="button" class="btn" data-cerrar>Cerrar</button><button class="btn claude" value="claude">Realizar con Claude</button></div>
    </form>`, (fd, accion) => {
      if (accion === "editar") setTimeout(() => formTarea(t), 0);
      if (accion === "claude") setTimeout(() => conClaude(t), 0);
    });
    dlg.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => { const x = st.tareas.find((y) => y.id === b.dataset.ver); if (x) verTarea(x); }));
  }
  let _assets;
  const assetsNs = () => (_assets ??= (async () => { try { return await window.claude?.use?.("assets"); } catch { return null; } })());
  let _sample;
  const sampleNs = () => (_sample ??= (async () => { try { return await window.claude?.use?.("sample"); } catch { return null; } })());

  // ── Realizar la tarea con Claude ─────────────────────
  function contextoTarea(t) {
    const padre = st.tareas.find((x) => x.id === t.padre);
    const subs = st.tareas.filter((x) => x.padre === t.id);
    return [
      `Tarea: ${t.titulo}`,
      `Versión: ${t.version} · Prioridad: ${t.prioridad} · Estado: ${t.estado} · Responsable: ${t.responsable || "sin asignar"}`,
      `Fechas: ${t.inicio || "?"} a ${t.fin || "?"} · Valor: ${cop(valor(t))} COP`,
      padre ? `Forma parte de: ${padre.titulo}${padre.descripcion ? " — " + padre.descripcion : ""}` : "",
      t.descripcion ? `Descripción: ${t.descripcion}` : "Descripción: (sin descripción)",
      subs.length ? `Subtareas: ${subs.map((x) => `${x.titulo} [${x.estado}]`).join("; ")}` : "",
      ...GUIA.filter(([k]) => t.guia?.[k]).map(([k, n]) => `${n}:\n${t.guia[k]}`),
      (t.evidencias || []).length ? `Evidencias ya entregadas: ${t.evidencias.map((e) => e.nombre).join("; ")}` : "",
    ].filter(Boolean).join("\n");
  }
  const PROYECTO = `Proyecto: PaguroERP, ERP contable y financiero de Paguro Corp (Colombia).
Stack: Next.js 16 (App Router, proxy.ts, Cache Components), React 19, TypeScript, Supabase (Postgres, Auth, RLS, pgvector), Anthropic SDK, Vitest con PGlite, Tailwind 4, Node 24. Corre hoy en un PC Windows.
Reglas del repositorio: responder en español; arquitectura modular obligatoria (todo lo de un módulo vive en src/modules/<modulo>/ con core, integraciones, repo, services, api, ui, cli, tests; core/ es puro; las rutas de src/app son delgadas; un módulo no importa a otro); pruebas junto al módulo; migraciones con nombre <fecha>_<modulo>_<tema>.sql y nunca se editan una vez aplicadas; antes de terminar, npm test, npm run typecheck y npm run lint en verde; no dejar scripts sueltos.`;
  const promptCode = (t) => `${PROYECTO}\n\n${contextoTarea(t)}\n\nLee docs/ARQUITECTURA.md y el código del módulo relacionado antes de cambiar nada. Propón un plan corto, impleméntalo con pruebas y termina con npm test, npm run typecheck y npm run lint en verde. Al final, resume qué cambiaste para registrarlo como evidencia de la tarea.`;

  function conClaude(t) {
    const chat = [];
    abrir(`<form class="cl">
      <h2>Realizar con Claude</h2>
      <p class="muted" style="margin:0">${esc(t.version)} · ${esc(t.titulo)} · ${cop(valor(t))}</p>
      <div class="cl-code"><b>En el repositorio (Claude Code)</b><p class="muted">Copia estas instrucciones y pégalas en Claude Code abierto en la carpeta de PaguroERP: Claude leerá el código, hará los cambios y correrá las pruebas.</p><button type="button" class="btn sm" id="cl-copiar">Copiar instrucciones</button></div>
      <div id="cl-log" class="cl-log" aria-live="polite"></div>
      <div id="cl-chat"><label>Pregúntale a Claude sobre esta tarea<textarea id="cl-q" maxlength="6000" placeholder="Ej.: dame un plan paso a paso, ¿qué archivos toco?, revisa este error…"></textarea></label>
      <div class="acts"><button type="button" class="btn sm" data-p="Dame un plan paso a paso para hacer esta tarea, con los archivos que tocaría y las pruebas que debo escribir.">Plan paso a paso</button><button type="button" class="btn sm" data-p="Explícame con un ejemplo sencillo los fundamentos de programación que necesito para esta tarea y por qué se hace así.">Explícame los fundamentos</button><button type="button" class="btn sm" data-p="Escribe la lista de verificación para dar esta tarea por terminada y qué evidencias debo adjuntar.">Criterios de entrega</button></div></div>
      <p class="muted" id="cl-sin" hidden style="margin:0">El chat con Claude no está disponible en esta vista. Ábrela desde claude.ai con tu sesión iniciada, o usa «Copiar instrucciones».</p>
      <div class="acts"><button type="button" class="btn left" id="cl-volver">Volver a la tarea</button><button type="button" class="btn" data-cerrar>Cerrar</button><button class="btn pri" value="enviar" id="cl-enviar">Enviar</button></div>
    </form>`, async (fd, accion) => { if (accion === "enviar") { enviar(); return false; } return false; });
    const $d = (s) => dlg.querySelector(s);
    const log = $d("#cl-log");
    let ctrl = null;
    const burbuja = (rol, txt) => { const d = document.createElement("div"); d.className = "cl-m " + rol; d.textContent = txt; log.append(d); log.scrollTop = log.scrollHeight; return d; };
    $d("#cl-copiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(promptCode(t)); toast("Instrucciones copiadas"); } catch { burbuja("yo", promptCode(t)); toast("Cópialas desde el recuadro"); } });
    $d("#cl-volver").addEventListener("click", () => { ctrl?.abort(); setTimeout(() => verTarea(st.tareas.find((x) => x.id === t.id) || t), 0); });
    dlg.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { $d("#cl-q").value = b.dataset.p; enviar(); }));
    dlg.addEventListener("close", () => ctrl?.abort(), { once: true });
    sampleNs().then((s) => { if (!s && $d("#cl-chat")) { $d("#cl-chat").hidden = true; $d("#cl-enviar").hidden = true; $d("#cl-sin").hidden = false; } });
    async function enviar() {
      const q = $d("#cl-q").value.trim(); if (!q || ctrl) return;
      const sample = await sampleNs(); if (!sample) return;
      $d("#cl-q").value = ""; burbuja("yo", q);
      const sys = `Eres el asistente de desarrollo del centro del proyecto PaguroERP. Ayudas al programador a realizar la tarea asignada: planes concretos, código TypeScript listo para pegar, comandos y criterios de entrega. Responde en español, en texto plano (sin tablas HTML), breve y práctico. Si falta información del código, dilo y sugiere qué archivo revisar.\n\n${PROYECTO}\n\n${contextoTarea(t)}`;
      chat.push({ role: "user", content: q });
      const msgs = chat.map((m, i) => (i === 0 ? { role: "user", content: `${sys}\n\nPregunta: ${m.content}` } : m));
      const out = burbuja("cl", "Pensando…"); ctrl = new AbortController(); $d("#cl-enviar").disabled = true;
      try { const r = await sample(msgs, { cache: false, signal: ctrl.signal, modelTier: "complex", onText: ({ text }) => { out.textContent = text; log.scrollTop = log.scrollHeight; } }); out.textContent = r.text + (r.truncated ? "\n\n(respuesta cortada)" : ""); chat.push({ role: "assistant", content: r.text }); }
      catch (e) { chat.pop(); out.textContent = e?.code === "not_granted" ? "No diste permiso para usar Claude en esta página." : e?.code === "rate_limited" ? "Demasiadas consultas seguidas; espera un momento." : e?.name === "AbortError" ? "Cancelado." : `No se pudo consultar a Claude (${e?.code || "error"}).`; }
      ctrl = null; const b = $d("#cl-enviar"); if (b) b.disabled = false;
    }
  }

  function formActa(a = {}) {
    const nueva = !a.id;
    abrir(`<form>
      <h2>${nueva ? "Nueva reunión" : "Editar acta"}</h2>
      <label>Título<input name="titulo" required maxlength="140" value="${esc(a.titulo)}"></label>
      <div class="f2"><label>Fecha<input type="date" name="fecha" required value="${esc(a.fecha || hoy())}"></label><label>Hora<input type="time" name="hora" value="${esc(a.hora)}"></label></div>
      <label>Asistentes (separados por coma)<input name="asistentes" maxlength="500" value="${esc((a.asistentes || []).join(", "))}"></label>
      <label>Descripción y acuerdos<textarea name="descripcion" maxlength="8000">${esc(a.descripcion)}</textarea></label>
      <label>Enlace de la grabación<input type="url" name="grabacion" placeholder="https://" value="${esc(a.grabacion)}"></label>
      <div class="acts">${nueva ? "" : '<button class="btn bad left" value="borrar" formnovalidate>Eliminar</button>'}<button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn pri" value="ok">Guardar</button></div>
    </form>`, async (fd, accion) => {
      if (accion === "borrar") { if (await confirmar("Se eliminará el acta.")) await borrar("actas", a.id); return; }
      const d = Object.fromEntries(fd.entries());
      if (d.grabacion && !urlSegura(d.grabacion)) { toast("El enlace debe empezar por https://"); return false; }
      await guardar("actas", a.id, { titulo: d.titulo, fecha: d.fecha, hora: d.hora || "", asistentes: d.asistentes.split(",").map((x) => x.trim()).filter(Boolean), descripcion: d.descripcion || "", grabacion: d.grabacion || "" });
    });
  }

  document.addEventListener("DOMContentLoaded", menu);
  return { CATS, PRESUPUESTO_TOTAL, VERSIONES, ESTADOS, PRIOS, MES, MESES, esc, ymd, hoy, fecha, esFecha, fmt, dias, urlSegura, chipEstado, chipPrio, vencida, st, alCambiar, conectar, guardar, borrar, cambiarEstado, arbol, avance, formTarea, verTarea, conClaude, valor, cop, evUrl, formActa, confirmar, toast, banner };
})();
// Etiquetas de las tablas apiladas en teléfono.
new MutationObserver(() => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || ""; } }).observe(document.documentElement, { childList: true, subtree: true });
