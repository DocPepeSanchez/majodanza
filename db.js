// Koreia - Database setup (SQLite via better-sqlite3)
// Schema for users, dance knowledge base, and choreographies.

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.KOREIA_DB || path.join(__dirname, 'koreia.db');

// Ensure directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','creator','user')),
  display_name  TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','blocked')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Dance knowledge base ----------

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  position    INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subcategories (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id    INTEGER NOT NULL,
  slug           TEXT UNIQUE NOT NULL,
  name           TEXT NOT NULL,
  description    TEXT,
  characteristics TEXT,   -- JSON array
  tech_reqs      TEXT,    -- JSON array
  physical_reqs  TEXT,    -- JSON array
  risks          TEXT,    -- JSON array
  examples       TEXT,    -- JSON array (choreography examples)
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS techniques (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  subcategory_id INTEGER NOT NULL,
  name           TEXT NOT NULL,
  description    TEXT,
  risks          TEXT,   -- JSON array
  FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS movements (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  technique_id INTEGER,               -- optional binding to a technique
  subcategory_id INTEGER NOT NULL,    -- always belongs to a subcategory
  name         TEXT NOT NULL,
  kind         TEXT CHECK (kind IN ('base','acento','transicion')) DEFAULT 'base',
  description  TEXT,
  level        TEXT CHECK (level IN ('inicial','basico','intermedio','avanzado','profesional')) DEFAULT 'basico',
  FOREIGN KEY (technique_id) REFERENCES techniques(id) ON DELETE SET NULL,
  FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE
);

-- Choreographies ----------

CREATE TABLE IF NOT EXISTS choreographies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  creator_id    INTEGER NOT NULL,
  title         TEXT NOT NULL,
  synopsis      TEXT,
  narrative     TEXT,       -- linear | abstract | rhythmic
  duration_sec  INTEGER DEFAULT 240,
  level         TEXT DEFAULT 'intermedio',
  visibility    TEXT NOT NULL DEFAULT 'draft' CHECK (visibility IN ('draft','published')),
  generated     INTEGER NOT NULL DEFAULT 0, -- 0 manual, 1 algoritmo
  generator_params TEXT,    -- JSON snapshot if generated
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS choreography_sections (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  choreography_id  INTEGER NOT NULL,
  position         INTEGER NOT NULL,
  label            TEXT NOT NULL,     -- Intro, Desarrollo, Clímax, Resolución
  counts           INTEGER DEFAULT 16, -- number of 8-counts, e.g. 4 means 4x8 = 32 tiempos
  tempo            TEXT,               -- lento, moderado, rápido, libre
  narrative_beat   TEXT,               -- intencion de la sección
  movements_json   TEXT NOT NULL,      -- JSON array of { movementId, name, kind, techniqueName }
  FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id         INTEGER NOT NULL,
  choreography_id INTEGER NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, choreography_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE
);
`);

module.exports = db;
