CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  card_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('learning', 'mastered')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, lesson_id, card_key)
);

CREATE INDEX IF NOT EXISTS idx_user_progress_user_lesson
  ON user_progress (user_id, lesson_id);
