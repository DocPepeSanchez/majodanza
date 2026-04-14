// Koreia · Ágora del movimiento — SPA client
// Vanilla JS. Sin frameworks para mantener el peso mínimo y la claridad didáctica.

const api = async (path, opts = {}) => {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const el = (html) => {
  // Uso <template> en lugar de <div> para que el parser HTML conserve
  // fragmentos que son inválidos dentro de un div (por ejemplo <tr>).
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
const escapeHtml = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = {
  user: null,
  view: 'kb',
  kb: null,
  choreos: null,
  selectedChoreo: null,
  draft: null // borrador local (creador / generador)
};

function toast(msg, kind = 'ok') {
  const t = $('#toast');
  if (!t) { alert(msg); return; }
  t.textContent = msg;
  t.dataset.kind = kind;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2600);
}

// =============== Mount ================
async function boot() {
  const data = await api('/api/auth/me').catch(() => ({ user: null }));
  state.user = data.user;
  if (!state.user) renderAuth();
  else renderApp();
}

// =============== AUTH ================
function renderAuth() {
  const root = $('#app');
  root.innerHTML = '';
  root.appendChild($('#tpl-auth').content.cloneNode(true));

  $$('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.tabs button').forEach((x) => x.classList.toggle('is-active', x === b));
      $('#form-login').classList.toggle('is-hidden', b.dataset.tab !== 'login');
      $('#form-register').classList.toggle('is-hidden', b.dataset.tab !== 'register');
    })
  );

  $('#form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    try {
      const r = await api('/api/auth/login', { method: 'POST', body: fd });
      state.user = r.user;
      renderApp();
    } catch (err) { toast(err.message, 'error'); }
  });

  $('#form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    try {
      const r = await api('/api/auth/register', { method: 'POST', body: fd });
      if (r.pending) { toast(r.message, 'ok'); return; }
      state.user = r.user;
      renderApp();
    } catch (err) { toast(err.message, 'error'); }
  });
}

// =============== APP SHELL ================
function renderApp() {
  const root = $('#app');
  root.innerHTML = '';
  root.appendChild($('#tpl-app').content.cloneNode(true));

  const u = state.user;
  $('.role-chip').dataset.role = u.role;
  $('.role-chip').textContent =
    u.role === 'admin' ? 'Admin' : u.role === 'creator' ? 'Creador' : 'Espectador';
  $('[data-name]').textContent = u.display_name || u.username;

  // Nav: ocultar opciones no permitidas para el rol
  $$('.nav button').forEach((b) => {
    const only = b.dataset.only;
    if (only && !only.split(',').includes(u.role)) b.remove();
  });
  // Primera vista según rol
  let initial = 'kb';
  if (u.role === 'user') initial = 'choreos';
  state.view = initial;
  $$('.nav button').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.view === initial);
    b.addEventListener('click', () => setView(b.dataset.view));
  });

  $('#btn-logout').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    renderAuth();
  });

  setView(initial);
}

function setView(name) {
  state.view = name;
  $$('.nav button').forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
  const host = $('#view');
  host.innerHTML = '<p class="lead">Cargando...</p>';
  switch (name) {
    case 'kb':        return renderKB(host);
    case 'choreos':   return renderChoreos(host);
    case 'creator':   return renderCreator(host);
    case 'generator': return renderGenerator(host);
    case 'favs':      return renderFavs(host);
    case 'admin':     return renderAdmin(host);
  }
}

// =============== KNOWLEDGE BASE ================
async function renderKB(host) {
  if (!state.kb) state.kb = await api('/api/kb/tree');
  const tree = state.kb;
  host.innerHTML = `
    <h2>Mapa sistémico de la danza<small>Categoría · Subcategoría · Técnica · Movimiento</small></h2>
    <p class="lead">Explora el universo técnico del que puedes componer. Cada subcategoría expone sus características, requisitos físicos y técnicos, riesgos, técnicas formales y vocabulario de movimientos.</p>
    <div id="cats"></div>
  `;
  const cats = $('#cats', host);
  tree.forEach((cat) => {
    const c = el(`
      <article class="cat">
        <header class="cat__h">
          <h3>${escapeHtml(cat.name)}</h3>
          <span class="badge">${cat.subcategories.length} subcat.</span>
        </header>
        <div class="cat__body">
          <p>${escapeHtml(cat.description || '')}</p>
          <div class="subs"></div>
        </div>
      </article>`);
    const body = $('.cat__body', c);
    const header = $('.cat__h', c);
    body.hidden = true;
    header.addEventListener('click', () => (body.hidden = !body.hidden));

    const subsHost = $('.subs', c);
    cat.subcategories.forEach((sub) => {
      subsHost.appendChild(
        el(`
        <div class="sub">
          <h4>${escapeHtml(sub.name)}</h4>
          <div class="chips">
            ${sub.movements.map((m) => `<span class="chip chip--${m.kind}">${escapeHtml(m.name)}</span>`).join('')}
          </div>
          <details>
            <summary>Características técnicas</summary>
            <ul>${sub.characteristics.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </details>
          <details>
            <summary>Requisitos técnicos</summary>
            <ul>${sub.tech_reqs.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </details>
          <details>
            <summary>Requisitos físicos</summary>
            <ul>${sub.physical_reqs.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </details>
          <details>
            <summary>Riesgos</summary>
            <ul>${sub.risks.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </details>
          <details>
            <summary>Técnicas formales (${sub.techniques.length})</summary>
            <ul>${sub.techniques.map((t) => `<li><strong>${escapeHtml(t.name)}</strong> — riesgos: ${t.risks.map(escapeHtml).join('; ') || '—'}</li>`).join('')}</ul>
          </details>
          <details>
            <summary>Ejemplos coreográficos</summary>
            <ul>${sub.examples.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </details>
        </div>`)
      );
    });
    cats.appendChild(c);
  });
}

// =============== CHOREOGRAPHIES LIST ================
async function renderChoreos(host) {
  state.choreos = await api('/api/choreos');
  const u = state.user;
  host.innerHTML = `
    <h2>Coreografías<small>${u.role === 'user' ? 'Obras publicadas para espectadores' : 'Tus obras + publicadas de la comunidad'}</small></h2>
    <div class="grid" id="list"></div>
  `;
  const list = $('#list', host);
  if (!state.choreos.length) {
    list.innerHTML = '<p class="lead">Aún no hay coreografías para mostrar.</p>';
    return;
  }
  state.choreos.forEach((c) => {
    const card = el(`
      <article class="card">
        <div class="meta">
          <span>${c.duration_sec}s</span> · <span>${escapeHtml(c.level)}</span> · <span>${escapeHtml(c.narrative)}</span>
        </div>
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.synopsis || '')}</p>
        <div class="row">
          <span class="badge badge--${c.visibility}">${c.visibility === 'published' ? 'publicada' : 'borrador'}</span>
          ${c.generated ? '<span class="badge badge--algo">algoritmo</span>' : ''}
          <span class="badge">${escapeHtml(c.creator?.display_name || c.creator?.username || '—')}</span>
        </div>
        <div class="row">
          <button class="btn btn--mini" data-act="open">Ver</button>
          ${u.role === 'user' ? '<button class="btn btn--mini" data-act="fav">★ Favorito</button>' : ''}
          ${(u.role === 'admin' || c.creator_id === u.id) ? '<button class="btn btn--mini" data-act="edit">Editar</button>' : ''}
          ${(u.role === 'admin' || c.creator_id === u.id) ? '<button class="btn btn--mini btn--danger" data-act="del">Borrar</button>' : ''}
        </div>
      </article>
    `);
    card.addEventListener('click', async (e) => {
      const act = e.target.dataset.act;
      if (act === 'open') openDetail(c.id);
      else if (act === 'fav') {
        try { await api(`/api/choreos/${c.id}/favorite`, { method: 'POST' }); toast('Agregada a favoritos'); }
        catch (err) { toast(err.message, 'error'); }
      } else if (act === 'edit') { editChoreo(c.id); }
      else if (act === 'del') {
        if (!confirm('¿Borrar esta coreografía?')) return;
        try { await api(`/api/choreos/${c.id}`, { method: 'DELETE' }); toast('Borrada'); setView('choreos'); }
        catch (err) { toast(err.message, 'error'); }
      }
    });
    list.appendChild(card);
  });
}

async function openDetail(id) {
  const c = await api(`/api/choreos/${id}`);
  const host = $('#view');
  host.innerHTML = `
    <button class="btn btn--mini" id="back">← Volver</button>
    <div class="detail">
      <h2>${escapeHtml(c.title)}<small>${escapeHtml(c.creator?.display_name || c.creator?.username || '')}</small></h2>
      <p class="lead">${escapeHtml(c.synopsis || '')}</p>
      <p class="lead"><em>Narrativa: ${escapeHtml(c.narrative)} · Duración: ${c.duration_sec}s · Nivel: ${escapeHtml(c.level)}</em></p>
      <div class="sections">
        ${c.sections.map((s) => `
          <article class="sec">
            <div class="sec-meta">${escapeHtml(s.label)} · ${s.counts}x8 · ${escapeHtml(s.tempo || '')} · ${escapeHtml(s.narrative_beat || '')}</div>
            <h4>${escapeHtml(s.label)}</h4>
            <div class="chips">
              ${(s.movements || []).map((m) => `<span class="chip chip--${m.kind || 'base'}" title="${escapeHtml(m.techniqueName || '')}">${escapeHtml(m.name)}</span>`).join('')}
            </div>
          </article>
        `).join('')}
      </div>
    </div>
  `;
  $('#back').addEventListener('click', () => setView('choreos'));
}

// =============== CREATOR (manual) ================
async function renderCreator(host, preloaded) {
  if (!state.kb) state.kb = await api('/api/kb/tree');
  const draft = preloaded || state.draft || {
    title: '',
    synopsis: '',
    narrative: 'linear',
    duration_sec: 240,
    level: 'intermedio',
    sections: [
      { label: 'Introducción', counts: 4, tempo: 'lento', narrative_beat: 'Exposición', movements: [] },
      { label: 'Desarrollo',    counts: 6, tempo: 'moderado', narrative_beat: 'Conflicto', movements: [] },
      { label: 'Clímax',        counts: 8, tempo: 'rápido', narrative_beat: 'Clímax', movements: [] },
      { label: 'Resolución',    counts: 4, tempo: 'libre', narrative_beat: 'Resolución', movements: [] }
    ]
  };
  state.draft = draft;

  host.innerHTML = `
    <h2>Creación manual<small>Método SCI · fases 1-7</small></h2>
    <p class="lead">Diseña la coreografía sección por sección siguiendo la lógica: diagnóstico → lenguaje → vocabulario → tiempo → narrativa → espacio → ensamble.</p>

    <div class="gen-card">
      <div class="gen-grid">
        <label>Título<input id="f-title" value="${escapeHtml(draft.title)}"/></label>
        <label>Nivel
          <select id="f-level">
            ${['inicial','basico','intermedio','avanzado','profesional'].map((l) => `<option ${draft.level===l?'selected':''}>${l}</option>`).join('')}
          </select>
        </label>
        <label>Narrativa
          <select id="f-narr">
            ${['linear','abstract','rhythmic'].map((l) => `<option ${draft.narrative===l?'selected':''}>${l}</option>`).join('')}
          </select>
        </label>
        <label>Duración (segundos)<input type="number" id="f-dur" value="${draft.duration_sec}"/></label>
      </div>
      <label style="display:block;margin-top:10px">Sinopsis
        <textarea id="f-syn" rows="2">${escapeHtml(draft.synopsis)}</textarea>
      </label>
    </div>

    <div id="sections"></div>
    <button class="btn" id="add-sec">+ Agregar sección</button>
    <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn--primary" id="save-draft">Guardar borrador</button>
      <button class="btn" id="save-publish">Guardar y publicar</button>
    </div>
  `;

  const sectionsHost = $('#sections', host);
  const renderSections = () => {
    sectionsHost.innerHTML = '';
    draft.sections.forEach((sec, idx) => sectionsHost.appendChild(sectionBlock(sec, idx, draft, renderSections)));
  };
  renderSections();

  $('#add-sec').addEventListener('click', () => {
    draft.sections.push({ label: `Sección ${draft.sections.length + 1}`, counts: 4, tempo: 'moderado', narrative_beat: '', movements: [] });
    renderSections();
  });

  const collect = () => {
    draft.title = $('#f-title').value.trim();
    draft.level = $('#f-level').value;
    draft.narrative = $('#f-narr').value;
    draft.duration_sec = +$('#f-dur').value || 240;
    draft.synopsis = $('#f-syn').value.trim();
  };

  $('#save-draft').addEventListener('click', async () => {
    collect();
    if (!draft.title) return toast('Falta título', 'error');
    try {
      const saved = await api('/api/choreos', { method: 'POST', body: { ...draft, generated: 0 } });
      toast('Borrador guardado');
      state.draft = null;
      setView('choreos');
    } catch (err) { toast(err.message, 'error'); }
  });

  $('#save-publish').addEventListener('click', async () => {
    collect();
    if (!draft.title) return toast('Falta título', 'error');
    try {
      const saved = await api('/api/choreos', { method: 'POST', body: { ...draft, generated: 0 } });
      await api(`/api/choreos/${saved.id}`, { method: 'PUT', body: { visibility: 'published' } });
      toast('Publicada');
      state.draft = null;
      setView('choreos');
    } catch (err) { toast(err.message, 'error'); }
  });
}

function sectionBlock(sec, idx, draft, rerender) {
  const block = el(`
    <div class="section-block">
      <div class="section-block__head">
        <input type="text" value="${escapeHtml(sec.label)}" data-k="label" />
        <input type="number" value="${sec.counts}" min="1" max="16" data-k="counts" style="width:70px" title="x8"/>
        <select data-k="tempo">
          ${['lento','moderado','rápido','libre','sincopado'].map((t) => `<option ${sec.tempo===t?'selected':''}>${t}</option>`).join('')}
        </select>
        <input type="text" value="${escapeHtml(sec.narrative_beat || '')}" data-k="narrative_beat" placeholder="intención"/>
        <button class="btn btn--mini btn--danger" data-act="remove">Quitar</button>
      </div>
      <div class="mov-list"></div>
      <div class="add-mov">
        <select data-k="sub"></select>
        <select data-k="mov"></select>
        <button class="btn btn--mini" data-act="add-mov">+ agregar</button>
      </div>
    </div>
  `);

  // sync fields
  block.querySelectorAll('[data-k]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const k = inp.dataset.k;
      if (!k) return;
      sec[k] = inp.type === 'number' ? +inp.value : inp.value;
    });
  });

  block.querySelector('[data-act="remove"]').addEventListener('click', () => {
    draft.sections.splice(idx, 1);
    rerender();
  });

  const movListHost = $('.mov-list', block);
  const refreshMovs = () => {
    movListHost.innerHTML = '';
    (sec.movements || []).forEach((m, i) => {
      const row = el(`
        <div class="mov-row">
          <span class="chip chip--${m.kind || 'base'}">${m.kind || 'base'}</span>
          <span class="name">${escapeHtml(m.name)}</span>
          <span class="sub-tag">${escapeHtml(m.subcategory || '')}</span>
          <button class="btn btn--mini">×</button>
        </div>
      `);
      row.querySelector('button').addEventListener('click', () => {
        sec.movements.splice(i, 1);
        refreshMovs();
      });
      movListHost.appendChild(row);
    });
  };
  refreshMovs();

  // Build sub & movement selects from KB
  const subSel = block.querySelector('[data-k="sub"]');
  const movSel = block.querySelector('[data-k="mov"]');
  const allSubs = [];
  (state.kb || []).forEach((cat) => cat.subcategories.forEach((s) => allSubs.push({ ...s, catName: cat.name })));
  allSubs.forEach((s) =>
    subSel.appendChild(el(`<option value="${s.id}">${s.catName} · ${s.name}</option>`))
  );
  const fillMovs = () => {
    const sub = allSubs.find((s) => String(s.id) === subSel.value);
    movSel.innerHTML = '';
    (sub?.movements || []).forEach((m) =>
      movSel.appendChild(el(`<option value="${m.id}">[${m.kind}] ${m.name}</option>`))
    );
  };
  subSel.addEventListener('change', fillMovs);
  fillMovs();

  block.querySelector('[data-act="add-mov"]').addEventListener('click', () => {
    const sub = allSubs.find((s) => String(s.id) === subSel.value);
    const mov = sub?.movements.find((m) => String(m.id) === movSel.value);
    if (!mov) return;
    sec.movements = sec.movements || [];
    sec.movements.push({
      movementId: mov.id,
      name: mov.name,
      kind: mov.kind,
      subcategory: sub.name
    });
    refreshMovs();
  });

  return block;
}

// =============== GENERATOR (sección separada) ================
async function renderGenerator(host) {
  if (!state.kb) state.kb = await api('/api/kb/tree');
  const subs = [];
  state.kb.forEach((cat) => cat.subcategories.forEach((s) => subs.push({ ...s, catName: cat.name })));
  const opts = subs.map((s) => `<option value="${s.slug}">${s.catName} · ${s.name}</option>`).join('');

  host.innerHTML = `
    <h2>Generador algorítmico asistido<small>Sección complementaria · No sustituye la creación manual</small></h2>
    <div class="disclaimer">
      Este apartado es una herramienta auxiliar para la exploración, combinación y organización automática de material coreográfico. No sustituye el proceso manual de diseño ni la validación artística, técnica y corporal realizada por el creador.
    </div>

    <div class="gen-card">
      <div class="gen-grid">
        <label>Técnica base<select id="g-base">${opts}</select></label>
        <label>Complemento<select id="g-comp"><option value="">(ninguno)</option>${opts}</select></label>
        <label>Acento<select id="g-acc"><option value="">(ninguno)</option>${opts}</select></label>
        <label>Nivel
          <select id="g-level">
            ${['inicial','basico','intermedio','avanzado','profesional'].map((l) => `<option ${l==='intermedio'?'selected':''}>${l}</option>`).join('')}
          </select>
        </label>
        <label>Narrativa
          <select id="g-narr">
            <option value="linear">Lineal (dramática)</option>
            <option value="abstract">Abstracta</option>
            <option value="rhythmic">Rítmica</option>
          </select>
        </label>
        <label>Secciones<input type="number" id="g-sc" value="4" min="2" max="8"/></label>
        <label>Duración (s)<input type="number" id="g-dur" value="240" min="60" max="900"/></label>
        <label>Semilla<input type="number" id="g-seed" placeholder="vacío = aleatoria"/></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="btn btn--primary" id="g-run">Generar borrador</button>
        <button class="btn" id="g-save" disabled>Guardar como borrador manual</button>
      </div>
    </div>

    <div id="g-preview"></div>
  `;

  const runPreview = async () => {
    const body = {
      base_subcategory_slug: $('#g-base').value,
      complement_subcategory_slug: $('#g-comp').value || null,
      accent_subcategory_slug: $('#g-acc').value || null,
      level: $('#g-level').value,
      narrative_style: $('#g-narr').value,
      sections_count: +$('#g-sc').value,
      duration_sec: +$('#g-dur').value,
      seed: $('#g-seed').value ? +$('#g-seed').value : undefined
    };
    try {
      const draft = await api('/api/generator/preview', { method: 'POST', body });
      state.draft = draft;
      $('#g-save').disabled = false;
      renderPreviewInto($('#g-preview'), draft);
    } catch (err) { toast(err.message, 'error'); }
  };

  $('#g-run').addEventListener('click', runPreview);
  $('#g-save').addEventListener('click', () => {
    if (!state.draft) return;
    setView('creator');
    // renderCreator reads state.draft as preloaded.
    setTimeout(() => renderCreator($('#view'), state.draft), 0);
  });

  // Primera corrida automática
  runPreview();
}

function renderPreviewInto(host, draft) {
  host.innerHTML = `
    <h2 style="margin-top:16px">${escapeHtml(draft.title)}<small>vista previa generada</small></h2>
    <p class="lead">${escapeHtml(draft.synopsis)}</p>
    <div class="detail"><div class="sections">
      ${draft.sections.map((s) => `
        <article class="sec">
          <div class="sec-meta">${escapeHtml(s.label)} · ${s.counts}x8 · ${escapeHtml(s.tempo || '')} · ${escapeHtml(s.narrative_beat || '')}</div>
          <h4>${escapeHtml(s.label)}</h4>
          <div class="chips">
            ${s.movements.map((m) => `<span class="chip chip--${m.kind}" title="${escapeHtml((m.techniqueName||'') + ' · ' + (m.spatial||'') + ' · ' + (m.energy||'') + ' · ' + (m.variation||''))}">${escapeHtml(m.name)}</span>`).join('')}
          </div>
        </article>
      `).join('')}
    </div></div>
    <div class="disclaimer" style="margin-top:12px">
      ${(draft.safety_notes || []).map((n) => '· ' + escapeHtml(n)).join('<br>')}
    </div>
  `;
}

// =============== FAVORITES (user) ================
async function renderFavs(host) {
  const rows = await api('/api/me/favorites');
  host.innerHTML = `<h2>Favoritos<small>obras guardadas</small></h2>`;
  if (!rows.length) {
    host.appendChild(el('<p class="lead">Aún no marcas ninguna obra como favorita.</p>'));
    return;
  }
  const grid = el('<div class="grid"></div>');
  rows.forEach((c) => {
    const card = el(`
      <article class="card">
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.synopsis || '')}</p>
        <div class="row">
          <button class="btn btn--mini">Ver</button>
          <button class="btn btn--mini btn--danger">Quitar</button>
        </div>
      </article>
    `);
    card.querySelectorAll('button')[0].addEventListener('click', () => openDetail(c.id));
    card.querySelectorAll('button')[1].addEventListener('click', async () => {
      await api(`/api/choreos/${c.id}/favorite`, { method: 'DELETE' });
      setView('favs');
    });
    grid.appendChild(card);
  });
  host.appendChild(grid);
}

// =============== ADMIN ================
async function renderAdmin(host) {
  const users = await api('/api/admin/users');
  host.innerHTML = `
    <h2>Administración<small>usuarios y aprobaciones</small></h2>
    <p class="lead">Aprueba creadores pendientes, cambia roles y bloquea cuentas.</p>
    <table class="u-table">
      <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
      <tbody></tbody>
    </table>
  `;
  const tb = $('.u-table tbody', host);
  users.forEach((u) => {
    const tr = el(`
      <tr>
        <td><strong>${escapeHtml(u.display_name || u.username)}</strong><br><small>${escapeHtml(u.email)}</small></td>
        <td>
          <select data-k="role">
            ${['admin','creator','user'].map((r) => `<option ${u.role===r?'selected':''}>${r}</option>`).join('')}
          </select>
        </td>
        <td>
          <select data-k="status">
            ${['active','pending','blocked'].map((s) => `<option ${u.status===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </td>
        <td><small>${escapeHtml(u.created_at)}</small></td>
        <td><button class="btn btn--mini">Guardar</button></td>
      </tr>
    `);
    tr.querySelector('button').addEventListener('click', async () => {
      const role = tr.querySelector('[data-k="role"]').value;
      const status = tr.querySelector('[data-k="status"]').value;
      try {
        await api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { role, status } });
        toast('Actualizado');
      } catch (err) { toast(err.message, 'error'); }
    });
    tb.appendChild(tr);
  });
}

async function editChoreo(id) {
  const c = await api(`/api/choreos/${id}`);
  state.draft = {
    id: c.id,
    title: c.title,
    synopsis: c.synopsis,
    narrative: c.narrative,
    duration_sec: c.duration_sec,
    level: c.level,
    sections: c.sections.map((s) => ({
      label: s.label, counts: s.counts, tempo: s.tempo, narrative_beat: s.narrative_beat, movements: s.movements || []
    }))
  };
  setView('creator');
}

// ============ start ============
boot();
