CREATE TABLE IF NOT EXISTS stories (
 id TEXT PRIMARY KEY NOT NULL,
 kind TEXT NOT NULL CHECK (kind IN ('fragment','chapter')),
 title TEXT NOT NULL,
 subtitle TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'Família',
 summary TEXT NOT NULL DEFAULT '',
 content TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 published_at TEXT
);
