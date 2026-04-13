// Koreia - Ágora del Movimiento
// Servidor Express + SQLite.
// Rutas: auth, knowledge base, choreografías, generador algorítmico, admin.

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const db = require('./db');
const runSeed = require('./seed');

runSeed();

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Utilidades ----------
const J = (s) => { try { return JSON.parse(s || '[]'); } catch { return []; } };

function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

function createSession(userId) {
  const token = newToken();
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
  db.prepare('INSERT INTO sessions (token,user_id,expires_at) VALUES (?,?,?)').run(token, userId, expires);
  return token;
}

function authFromReq(req) {
  const token = req.cookies.koreia_token;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`
    )
    .get(token);
  return row || null;
}

function requireAuth(req, res, next) {
  const u = authFromReq(req);
  if (!u) return res.status(401).json({ error: 'No autenticado' });
  if (u.status !== 'active') return res.status(403).json({ error: 'Cuenta no activa' });
  req.user = u;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'No autenticado' });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ error: 'Sin permiso (rol requerido)' });
    next();
  };
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    role: u.role,
    display_name: u.display_name,
    status: u.status
  };
}

// =====================================================
// AUTH
// =====================================================
app.post('/api/auth/register', (req, res) => {
  const { username, email, password, display_name, role } = req.body || {};
  if (!username || !email || !password)
    return res.status(400).json({ error: 'Faltan campos obligatorios' });

  // Solo se pueden registrar creadores o usuarios desde la UI pública.
  // Los creadores quedan en estado 'pending' (el admin los aprueba).
  const safeRole = role === 'creator' ? 'creator' : 'user';
  const status = safeRole === 'creator' ? 'pending' : 'active';

  try {
    const hash = bcrypt.hashSync(password, 10);
    const info = db
      .prepare(
        `INSERT INTO users (username,email,password_hash,role,display_name,status)
         VALUES (?,?,?,?,?,?)`
      )
      .run(username.trim(), email.trim().toLowerCase(), hash, safeRole, display_name || username, status);

    if (status === 'pending') {
      return res.json({
        ok: true,
        pending: true,
        message: 'Tu cuenta de creador quedó pendiente de aprobación por el admin.'
      });
    }
    const token = createSession(info.lastInsertRowid);
    res.cookie('koreia_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7 });
    const user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
    res.json({ ok: true, user: sanitizeUser(user) });
  } catch (e) {
    if (String(e.message).includes('UNIQUE'))
      return res.status(409).json({ error: 'Usuario o correo ya registrado' });
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Faltan credenciales' });
  const u = db
    .prepare('SELECT * FROM users WHERE username=? OR email=?')
    .get(username.trim(), username.trim().toLowerCase());
  if (!u) return res.status(401).json({ error: 'Credenciales inválidas' });
  if (!bcrypt.compareSync(password, u.password_hash))
    return res.status(401).json({ error: 'Credenciales inválidas' });
  if (u.status === 'pending')
    return res.status(403).json({ error: 'Cuenta pendiente de aprobación' });
  if (u.status === 'blocked') return res.status(403).json({ error: 'Cuenta bloqueada' });
  const token = createSession(u.id);
  res.cookie('koreia_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7 });
  res.json({ ok: true, user: sanitizeUser(u) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies.koreia_token;
  if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
  res.clearCookie('koreia_token');
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const u = authFromReq(req);
  if (!u) return res.json({ user: null });
  res.json({ user: sanitizeUser(u) });
});

// =====================================================
// KNOWLEDGE BASE (categorías → subcategorías → técnicas → movimientos)
// =====================================================
app.get('/api/kb/tree', requireAuth, (req, res) => {
  const cats = db.prepare('SELECT * FROM categories ORDER BY position').all();
  const subs = db.prepare('SELECT * FROM subcategories').all();
  const techs = db.prepare('SELECT * FROM techniques').all();
  const movs = db.prepare('SELECT * FROM movements').all();

  const subByCat = {};
  subs.forEach((s) => {
    subByCat[s.category_id] = subByCat[s.category_id] || [];
    subByCat[s.category_id].push({
      ...s,
      characteristics: J(s.characteristics),
      tech_reqs: J(s.tech_reqs),
      physical_reqs: J(s.physical_reqs),
      risks: J(s.risks),
      examples: J(s.examples),
      techniques: techs
        .filter((t) => t.subcategory_id === s.id)
        .map((t) => ({ ...t, risks: J(t.risks) })),
      movements: movs.filter((m) => m.subcategory_id === s.id)
    });
  });

  res.json(
    cats.map((c) => ({ ...c, subcategories: subByCat[c.id] || [] }))
  );
});

app.get('/api/kb/movements', requireAuth, (req, res) => {
  const { subcategory_id, technique_id, kind } = req.query;
  let q = 'SELECT * FROM movements WHERE 1=1';
  const params = [];
  if (subcategory_id) { q += ' AND subcategory_id=?'; params.push(subcategory_id); }
  if (technique_id)  { q += ' AND technique_id=?';  params.push(technique_id); }
  if (kind)          { q += ' AND kind=?';          params.push(kind); }
  res.json(db.prepare(q).all(...params));
});

// =====================================================
// CHOREOGRAPHIES
// =====================================================
function loadChoreoFull(id) {
  const c = db.prepare('SELECT * FROM choreographies WHERE id=?').get(id);
  if (!c) return null;
  const sections = db
    .prepare('SELECT * FROM choreography_sections WHERE choreography_id=? ORDER BY position')
    .all(id)
    .map((s) => ({ ...s, movements: J(s.movements_json) }));
  const creator = db.prepare('SELECT id,username,display_name FROM users WHERE id=?').get(c.creator_id);
  return { ...c, generator_params: c.generator_params ? JSON.parse(c.generator_params) : null, sections, creator };
}

// Lista:
//  - admin: todas
//  - creator: propias + publicadas de otros
//  - user: publicadas
app.get('/api/choreos', requireAuth, (req, res) => {
  const u = req.user;
  let rows;
  if (u.role === 'admin') {
    rows = db.prepare('SELECT * FROM choreographies ORDER BY updated_at DESC').all();
  } else if (u.role === 'creator') {
    rows = db
      .prepare(
        `SELECT * FROM choreographies
         WHERE creator_id=? OR visibility='published'
         ORDER BY updated_at DESC`
      )
      .all(u.id);
  } else {
    rows = db
      .prepare(`SELECT * FROM choreographies WHERE visibility='published' ORDER BY updated_at DESC`)
      .all();
  }
  const creatorsById = {};
  db.prepare('SELECT id,username,display_name FROM users')
    .all()
    .forEach((r) => (creatorsById[r.id] = r));
  res.json(rows.map((r) => ({ ...r, creator: creatorsById[r.creator_id] })));
});

app.get('/api/choreos/:id', requireAuth, (req, res) => {
  const c = loadChoreoFull(+req.params.id);
  if (!c) return res.status(404).json({ error: 'No encontrada' });
  const u = req.user;
  if (c.visibility !== 'published' && u.role !== 'admin' && c.creator_id !== u.id)
    return res.status(403).json({ error: 'Sin permiso' });
  res.json(c);
});

app.post('/api/choreos', requireAuth, requireRole('creator', 'admin'), (req, res) => {
  const { title, synopsis, narrative, duration_sec, level, sections, generated, generator_params } =
    req.body || {};
  if (!title) return res.status(400).json({ error: 'Falta título' });
  const info = db
    .prepare(
      `INSERT INTO choreographies
        (creator_id,title,synopsis,narrative,duration_sec,level,visibility,generated,generator_params)
        VALUES (?,?,?,?,?,?, 'draft', ?, ?)`
    )
    .run(
      req.user.id,
      title,
      synopsis || '',
      narrative || 'linear',
      duration_sec || 240,
      level || 'intermedio',
      generated ? 1 : 0,
      generator_params ? JSON.stringify(generator_params) : null
    );
  const choreoId = info.lastInsertRowid;
  const insSec = db.prepare(
    `INSERT INTO choreography_sections
      (choreography_id,position,label,counts,tempo,narrative_beat,movements_json)
      VALUES (?,?,?,?,?,?,?)`
  );
  (sections || []).forEach((s, i) =>
    insSec.run(
      choreoId,
      i,
      s.label || `Sección ${i + 1}`,
      s.counts || 4,
      s.tempo || 'moderado',
      s.narrative_beat || '',
      JSON.stringify(s.movements || [])
    )
  );
  res.json(loadChoreoFull(choreoId));
});

app.put('/api/choreos/:id', requireAuth, requireRole('creator', 'admin'), (req, res) => {
  const id = +req.params.id;
  const c = db.prepare('SELECT * FROM choreographies WHERE id=?').get(id);
  if (!c) return res.status(404).json({ error: 'No encontrada' });
  if (req.user.role !== 'admin' && c.creator_id !== req.user.id)
    return res.status(403).json({ error: 'Sin permiso' });

  const { title, synopsis, narrative, duration_sec, level, visibility, sections } = req.body || {};
  db.prepare(
    `UPDATE choreographies SET
       title=COALESCE(?,title),
       synopsis=COALESCE(?,synopsis),
       narrative=COALESCE(?,narrative),
       duration_sec=COALESCE(?,duration_sec),
       level=COALESCE(?,level),
       visibility=COALESCE(?,visibility),
       updated_at=datetime('now')
     WHERE id=?`
  ).run(title, synopsis, narrative, duration_sec, level, visibility, id);

  if (Array.isArray(sections)) {
    db.prepare('DELETE FROM choreography_sections WHERE choreography_id=?').run(id);
    const ins = db.prepare(
      `INSERT INTO choreography_sections
       (choreography_id,position,label,counts,tempo,narrative_beat,movements_json)
       VALUES (?,?,?,?,?,?,?)`
    );
    sections.forEach((s, i) =>
      ins.run(
        id,
        i,
        s.label || `Sección ${i + 1}`,
        s.counts || 4,
        s.tempo || 'moderado',
        s.narrative_beat || '',
        JSON.stringify(s.movements || [])
      )
    );
  }

  res.json(loadChoreoFull(id));
});

app.delete('/api/choreos/:id', requireAuth, requireRole('creator', 'admin'), (req, res) => {
  const id = +req.params.id;
  const c = db.prepare('SELECT * FROM choreographies WHERE id=?').get(id);
  if (!c) return res.status(404).json({ error: 'No encontrada' });
  if (req.user.role !== 'admin' && c.creator_id !== req.user.id)
    return res.status(403).json({ error: 'Sin permiso' });
  db.prepare('DELETE FROM choreographies WHERE id=?').run(id);
  res.json({ ok: true });
});

// Favoritos (espectadores)
app.post('/api/choreos/:id/favorite', requireAuth, (req, res) => {
  const id = +req.params.id;
  db.prepare('INSERT OR IGNORE INTO favorites (user_id,choreography_id) VALUES (?,?)').run(req.user.id, id);
  res.json({ ok: true });
});
app.delete('/api/choreos/:id/favorite', requireAuth, (req, res) => {
  const id = +req.params.id;
  db.prepare('DELETE FROM favorites WHERE user_id=? AND choreography_id=?').run(req.user.id, id);
  res.json({ ok: true });
});
app.get('/api/me/favorites', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT c.* FROM favorites f
       JOIN choreographies c ON c.id = f.choreography_id
       WHERE f.user_id=? AND c.visibility='published'
       ORDER BY f.created_at DESC`
    )
    .all(req.user.id);
  res.json(rows);
});

// =====================================================
// GENERADOR ALGORÍTMICO (sección separada de la creación manual)
// =====================================================
//
// Parámetros aceptados:
//  {
//    base_subcategory_slug, complement_subcategory_slug, accent_subcategory_slug,
//    level, duration_sec, sections_count, narrative_style, seed
//  }
//
// Reglas del algoritmo (según la propuesta metodológica):
//  - Selecciona movimientos compatibles con el nivel.
//  - Por cada sección: al menos 1 base, máx 2 acentos consecutivos, 1 transición.
//  - Alterna niveles espaciales y aplica operaciones de variación.
//  - Devuelve estructura lista para guardar como borrador (draft).
//
// NO guarda automáticamente. El creador revisa, ajusta y guarda.

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SPATIAL_LEVELS = ['suelo', 'medio', 'alto'];
const ENERGIES = ['ligero', 'fuerte', 'sostenido', 'súbito', 'directo', 'indirecto'];
const VARIATIONS = ['original', 'inversión', 'retrogradación', 'ampliación', 'reducción'];

const SECTION_LABELS_BY_NARRATIVE = {
  linear:   ['Introducción', 'Desarrollo', 'Clímax', 'Resolución'],
  abstract: ['Apertura', 'Pulsación', 'Ruptura', 'Suspensión'],
  rhythmic: ['Entrada', 'Groove', 'Pico', 'Cierre']
};

const TEMPO_BY_POSITION = ['lento', 'moderado', 'rápido', 'libre'];

function getSubcategoryWithMovements(slug) {
  if (!slug) return null;
  const sub = db.prepare('SELECT * FROM subcategories WHERE slug=?').get(slug);
  if (!sub) return null;
  const movs = db.prepare('SELECT * FROM movements WHERE subcategory_id=?').all(sub.id);
  const cat  = db.prepare('SELECT * FROM categories WHERE id=?').get(sub.category_id);
  return { ...sub, movements: movs, category: cat };
}

function filterByLevel(movs, level) {
  const order = ['inicial', 'basico', 'intermedio', 'avanzado', 'profesional'];
  const max = order.indexOf(level || 'intermedio');
  if (max < 0) return movs;
  return movs.filter((m) => order.indexOf(m.level || 'basico') <= max);
}

function buildPhrase(rng, pools, counts) {
  // Una frase = 1x8 => 8 "slots".
  // Regla: al menos 1 base, no más de 2 acentos seguidos, 1 transición.
  const slots = [];
  const totalSlots = Math.max(8, counts * 8);
  let consecutiveAcentos = 0;

  for (let i = 0; i < totalSlots; i++) {
    const r = rng();
    let kind;
    if (consecutiveAcentos >= 2) kind = 'base';
    else if (r < 0.55) kind = 'base';
    else if (r < 0.85) kind = 'acento';
    else kind = 'transicion';

    // Mezcla entre pools (base 70%, complement 20%, accent 10%).
    const rp = rng();
    let poolName = 'base';
    if (rp > 0.7 && pools.complement.length) poolName = 'complement';
    else if (rp > 0.9 && pools.accent.length) poolName = 'accent';

    const pool = pools[poolName];
    const candidates = pool.filter((m) => m.kind === kind);
    const chosen = candidates.length ? pick(rng, candidates) : pool.length ? pick(rng, pool) : null;
    if (!chosen) continue;

    if (kind === 'acento') consecutiveAcentos += 1;
    else consecutiveAcentos = 0;

    slots.push({
      movementId: chosen.id,
      name: chosen.name,
      kind: chosen.kind,
      techniqueName: pools.techNameById[chosen.technique_id] || null,
      subcategory: chosen.__subName,
      pool: poolName,
      spatial: pick(rng, SPATIAL_LEVELS),
      energy: pick(rng, ENERGIES),
      variation: pick(rng, VARIATIONS)
    });
  }
  return slots;
}

app.post('/api/generator/preview', requireAuth, requireRole('creator', 'admin'), (req, res) => {
  const {
    base_subcategory_slug,
    complement_subcategory_slug,
    accent_subcategory_slug,
    level = 'intermedio',
    duration_sec = 240,
    sections_count = 4,
    narrative_style = 'linear',
    seed
  } = req.body || {};

  const base = getSubcategoryWithMovements(base_subcategory_slug);
  if (!base) return res.status(400).json({ error: 'Subcategoría base requerida' });
  const complement = getSubcategoryWithMovements(complement_subcategory_slug) || null;
  const accent     = getSubcategoryWithMovements(accent_subcategory_slug) || null;

  // Técnicas por id (para etiqueta legible)
  const techNameById = {};
  db.prepare('SELECT * FROM techniques').all().forEach((t) => (techNameById[t.id] = t.name));

  const tagWith = (list, subName) => list.map((m) => ({ ...m, __subName: subName }));

  const pools = {
    base:       filterByLevel(tagWith(base.movements, base.name), level),
    complement: complement ? filterByLevel(tagWith(complement.movements, complement.name), level) : [],
    accent:     accent ? filterByLevel(tagWith(accent.movements, accent.name), level) : [],
    techNameById
  };

  if (!pools.base.length)
    return res.status(400).json({ error: 'La subcategoría base no tiene movimientos disponibles para ese nivel' });

  const seedNum = typeof seed === 'number' ? seed : Math.floor(Math.random() * 1e9);
  const rng = mulberry32(seedNum);

  const labels = SECTION_LABELS_BY_NARRATIVE[narrative_style] || SECTION_LABELS_BY_NARRATIVE.linear;
  const sections = [];
  const sectionCount = Math.max(2, Math.min(8, sections_count));
  for (let i = 0; i < sectionCount; i++) {
    const counts = 2 + Math.round(rng() * 4); // entre 2x8 y 6x8
    const movements = buildPhrase(rng, pools, counts);
    sections.push({
      label: labels[i] || `Sección ${i + 1}`,
      counts,
      tempo: TEMPO_BY_POSITION[Math.min(i, TEMPO_BY_POSITION.length - 1)],
      narrative_beat:
        narrative_style === 'linear'
          ? ['Exposición', 'Conflicto', 'Clímax', 'Resolución'][i] || 'Variación'
          : narrative_style === 'rhythmic'
          ? ['Entrada rítmica', 'Groove', 'Explosión', 'Cierre'][i] || 'Variación'
          : ['Estado inicial', 'Pulsación', 'Ruptura', 'Suspensión'][i] || 'Variación',
      movements
    });
  }

  res.json({
    title: `Borrador algorítmico · ${base.name}`,
    synopsis: `Generado automáticamente con base ${base.name}${complement ? ', complemento ' + complement.name : ''}${accent ? ', acento ' + accent.name : ''}.`,
    narrative: narrative_style,
    duration_sec,
    level,
    generated: 1,
    generator_params: {
      base_subcategory_slug,
      complement_subcategory_slug,
      accent_subcategory_slug,
      level,
      duration_sec,
      sections_count,
      narrative_style,
      seed: seedNum
    },
    sections,
    safety_notes: [
      'Revisa compatibilidad biomecánica antes de ejecutar.',
      'Valida niveles de impacto y progresión.',
      'El algoritmo propone; tú decides como creador/director escénico.'
    ]
  });
});

// =====================================================
// ADMIN
// =====================================================
app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  const rows = db.prepare('SELECT id,username,email,role,display_name,status,created_at FROM users ORDER BY created_at DESC').all();
  res.json(rows);
});

app.put('/api/admin/users/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = +req.params.id;
  const { status, role } = req.body || {};
  db.prepare('UPDATE users SET status=COALESCE(?,status), role=COALESCE(?,role) WHERE id=?')
    .run(status, role, id);
  res.json({ ok: true });
});

// =====================================================
// Start
// =====================================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[koreia] Ágora del movimiento escuchando en http://localhost:${PORT}`);
});
