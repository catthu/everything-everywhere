-- Whole History schema
-- Time model: `year` is a signed Gregorian-style year as double precision.
--   Negative = BCE / years-before-present for deep time.
--   Big Bang ≈ -13800000000, present ≈ 2026.
-- Range events use year_end; point events leave year_end NULL.

CREATE TABLE IF NOT EXISTS events (
  id          BIGSERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  description TEXT        NOT NULL DEFAULT '',
  year_start  DOUBLE PRECISION NOT NULL,
  year_end    DOUBLE PRECISION,
  lane        TEXT        NOT NULL,   -- region / cosmic lane key (see lib/taxonomy)
  category    TEXT        NOT NULL,   -- thematic category key (see lib/taxonomy)
  lat         DOUBLE PRECISION,
  lng         DOUBLE PRECISION,
  importance  SMALLINT    NOT NULL DEFAULT 3,  -- 1..5, higher = shown sooner / bigger
  image_url   TEXT,
  source_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Polities: the finer-than-continent grain. A polity is a political entity with a
-- lifespan, nested under a macro-region (lane). Defunct states have an end_year;
-- ancient vs. modern versions of a place are simply two rows (same lane, different
-- years). successor_id links a polity to what came after it.
CREATE TABLE IF NOT EXISTS polities (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT        NOT NULL,
  lane         TEXT        NOT NULL,           -- macro region key
  start_year   DOUBLE PRECISION NOT NULL,
  end_year     DOUBLE PRECISION,               -- null = still exists
  parent_id    BIGINT REFERENCES polities(id) ON DELETE SET NULL,
  successor_id BIGINT REFERENCES polities(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS polities_lane_idx ON polities (lane);

ALTER TABLE events ADD COLUMN IF NOT EXISTS polity_id BIGINT REFERENCES polities(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS events_polity_idx ON events (polity_id);

-- Soft delete: rows are hidden, not destroyed, until purged from the Trash.
ALTER TABLE events ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Citations: an array of { title, url } objects backing each event.
ALTER TABLE events ADD COLUMN IF NOT EXISTS sources JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Semantic zoom: an event may be contained in a broader "composite" event
-- (D-Day inside World War II). Zoomed out you see the composite; zooming in
-- reveals the children. Kept a shallow tree (app-enforced, max depth 3).
ALTER TABLE events ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES events(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS events_parent_idx ON events (parent_id);

-- Multi-region reach: lanes a "global" event touched (e.g. WWII → europe,
-- eastasia, …). Drawn as a ribbon linking those lanes when the event is active.
ALTER TABLE events ADD COLUMN IF NOT EXISTS regions JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS events_year_start_idx ON events (year_start);
CREATE INDEX IF NOT EXISTS events_lane_idx       ON events (lane);
CREATE INDEX IF NOT EXISTS events_category_idx   ON events (category);
CREATE INDEX IF NOT EXISTS events_deleted_idx    ON events (deleted_at);

-- Directed links between events: how one thing led to, influenced, or descended
-- from another. Many of these span regions — that cross-regional thread is the point.
CREATE TABLE IF NOT EXISTS connections (
  id         BIGSERIAL PRIMARY KEY,
  from_id    BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  to_id      BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  kind       TEXT   NOT NULL DEFAULT 'influence',  -- influence | cause | migration | evolution
  label      TEXT   NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (from_id, to_id)
);

ALTER TABLE connections ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS connections_from_idx ON connections (from_id);
CREATE INDEX IF NOT EXISTS connections_to_idx   ON connections (to_id);

-- Stories: a named, ordered set of events forming a narrative. Events can belong
-- to many stories (a many-to-many via story_events).
CREATE TABLE IF NOT EXISTS stories (
  id          BIGSERIAL PRIMARY KEY,
  title       TEXT        NOT NULL,
  description TEXT        NOT NULL DEFAULT '',
  color       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS story_events (
  story_id BIGINT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  position INTEGER,  -- optional explicit order; otherwise chronological
  PRIMARY KEY (story_id, event_id)
);

CREATE INDEX IF NOT EXISTS story_events_story_idx ON story_events (story_id);
CREATE INDEX IF NOT EXISTS story_events_event_idx ON story_events (event_id);

-- Visitor-suggested events: held here (never in events) until an admin approves
-- them on the password-gated /review page.
CREATE TABLE IF NOT EXISTS suggestions (
  id          BIGSERIAL PRIMARY KEY,
  payload     JSONB       NOT NULL, -- a validated EventInput
  suggester   TEXT        NOT NULL DEFAULT '',
  status      TEXT        NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS suggestions_status_idx ON suggestions (status);

-- Generated newspaper front pages ("The World Street Journal"), cached forever
-- per year so each issue is written at most once. mode records whether the LLM
-- wrote it or the template fallback did (template issues regenerate when a key
-- becomes available).
CREATE TABLE IF NOT EXISTS papers (
  year       BIGINT      PRIMARY KEY,
  content    JSONB       NOT NULL,
  mode       TEXT        NOT NULL DEFAULT 'llm', -- llm | template
  model      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
