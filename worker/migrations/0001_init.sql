CREATE TABLE candidates (
  term TEXT PRIMARY KEY,
  synonyms_json TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE pairs (
  term_a TEXT NOT NULL,
  term_b TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  dislikes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate', 'confirmed', 'blocked')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (term_a, term_b),
  CHECK (term_a < term_b)
);
CREATE INDEX pairs_by_b ON pairs (term_b);

CREATE TABLE votes (
  term_a TEXT NOT NULL,
  term_b TEXT NOT NULL,
  client_hash TEXT NOT NULL,
  vote INTEGER NOT NULL CHECK (vote IN (1, -1)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (term_a, term_b, client_hash)
);

-- Money in billionths of a dollar, so no rounding can creep in.
CREATE TABLE budget (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  spent_nano INTEGER NOT NULL
);
INSERT INTO budget (id, spent_nano) VALUES (1, 0);

CREATE TABLE counters (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE inflight (
  term TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL
);
