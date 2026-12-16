-- The Demo pages (Policy check, Quote comparison). They work on synthetic documents drawn from code, so
-- nothing here refers to a client, a policy or any accounting record. A run keeps what Claude streamed,
-- so it can be replayed, and the day it ran, so its documents can be drawn again with the same dates.
CREATE TABLE demo_runs (
  id            bigserial PRIMARY KEY,
  kind          text NOT NULL CHECK (kind IN ('policy_check', 'quote_comparison')),
  case_id       text NOT NULL,
  as_of         date NOT NULL,
  started_by    int REFERENCES users(id),
  finished_at   timestamptz NOT NULL DEFAULT now(),
  ms            int NOT NULL,
  model         text NOT NULL,
  input_tokens  int NOT NULL DEFAULT 0,
  output_tokens int NOT NULL DEFAULT 0,
  events        jsonb NOT NULL,
  result        jsonb NOT NULL
);
CREATE INDEX demo_runs_case ON demo_runs (kind, case_id, id DESC);

-- The comparison PDFs made from a run: which quotes were shown, which were left out, and the file itself.
CREATE TABLE demo_presentations (
  id             bigserial PRIMARY KEY,
  run_id         bigint NOT NULL REFERENCES demo_runs(id) ON DELETE CASCADE,
  shown          text[] NOT NULL,
  left_out       text[] NOT NULL DEFAULT '{}',
  view           text NOT NULL CHECK (view IN ('summary', 'detailed')),
  recommendation boolean NOT NULL DEFAULT true,
  filename       text NOT NULL,
  file           bytea NOT NULL,
  created_by     int REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX demo_presentations_run ON demo_presentations (run_id, id DESC);
