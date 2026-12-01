import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const file = resolve(process.env.MARGIN_DB_PATH ?? "data/margin.db");
mkdirSync(dirname(file), { recursive: true });

export const db = new DatabaseSync(file);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS authors (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    wallet      TEXT NOT NULL UNIQUE,
    verified    INTEGER NOT NULL DEFAULT 0,   -- set by the Concordium ID check
    joined_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agents (
    id               INTEGER PRIMARY KEY,     -- Agent Registry token id
    badge            TEXT,                    -- badge token address, e.g. Mf22so...
    name             TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    wallet           TEXT NOT NULL,
    badge_valid      INTEGER NOT NULL DEFAULT 0,
    owner_verified   INTEGER NOT NULL DEFAULT 0,
    registered_at    TEXT NOT NULL,
    checked_at       TEXT,
    max_per_article  REAL NOT NULL DEFAULT 0.10,
    daily_limit      REAL NOT NULL DEFAULT 1.00
  );

  CREATE TABLE IF NOT EXISTS articles (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id     INTEGER NOT NULL REFERENCES authors(id),
    title         TEXT NOT NULL,
    body          TEXT NOT NULL,              -- full text, only served after payment
    price         REAL NOT NULL,
    licence       TEXT NOT NULL CHECK (licence IN ('summarise-only','quote-with-credit','full-use')),
    published_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sales (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id  INTEGER NOT NULL REFERENCES articles(id),
    agent_id    INTEGER NOT NULL REFERENCES agents(id),
    author_id   INTEGER NOT NULL REFERENCES authors(id),
    amount      REAL NOT NULL,
    tx_hash     TEXT NOT NULL UNIQUE,         -- one sale per on-chain transaction
    time        TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS sales_by_time    ON sales(time DESC);
  CREATE INDEX IF NOT EXISTS sales_by_author  ON sales(author_id);
  CREATE INDEX IF NOT EXISTS sales_by_agent   ON sales(agent_id);
`);

db.exec(`
  -- Agent Cards hosted for buyer agents. Immutable: a path is written once.
  CREATE TABLE IF NOT EXISTS agent_cards (
    path        TEXT PRIMARY KEY,             -- <owner>/card-<n>.json
    owner       TEXT NOT NULL,
    body        TEXT NOT NULL,                -- exact bytes that were hashed
    sha256      TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );
`);

// Added for author verification. ALTER fails harmlessly when the column already exists.
for (const col of ["name TEXT", "verified_at TEXT", "publish_key_hash TEXT"]) {
  try {
    db.exec(`ALTER TABLE authors ADD COLUMN ${col}`);
  } catch {
    /* already there */
  }
}
