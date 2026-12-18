-- Messages from the contact form on freightverse.io.
CREATE TABLE contact_submissions (
  id          TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL,          -- ISO 8601, UTC
  type        TEXT NOT NULL,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  company     TEXT,
  message     TEXT NOT NULL,
  country     TEXT,                   -- request.cf.country
  user_agent  TEXT,
  notified_at TEXT                    -- NULL: the notification email was not sent
);

CREATE INDEX idx_contact_submissions_created_at ON contact_submissions (created_at);
