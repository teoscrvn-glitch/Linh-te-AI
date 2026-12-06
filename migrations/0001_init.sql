CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  stars INTEGER NOT NULL DEFAULT 0 CHECK(stars >= 0),
  referral_code TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE TABLE IF NOT EXISTS star_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('credit','debit','admin')),
  amount INTEGER NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS ledger_user_idx ON star_ledger(user_id,id DESC);
CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_user_id TEXT NOT NULL REFERENCES users(id),
  invited_user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  status TEXT NOT NULL CHECK(status IN ('pending','qualified','rejected')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  qualified_at INTEGER
);

CREATE TABLE IF NOT EXISTS reward_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  reward_stars INTEGER NOT NULL CHECK(reward_stars > 0),
  task_type TEXT NOT NULL CHECK(task_type IN ('community','shortlink','review')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS reward_claims (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES reward_tasks(id),
  evidence TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(user_id,task_id)
);
CREATE INDEX IF NOT EXISTS reward_claims_status_idx ON reward_claims(status,created_at);
INSERT OR IGNORE INTO reward_tasks (id,title,description,reward_stars,task_type) VALUES
('community-box','Tham gia cộng đồng','Tham gia Box cộng đồng Linh Tê AI, gửi liên kết hoặc ảnh xác minh để quản trị viên kiểm tra.',20,'community'),
('shortlink-visit','Hoàn thành nhiệm vụ link','Hoàn thành link nhiệm vụ do hệ thống cung cấp. Phần thưởng chỉ được cộng sau khi xác minh.',5,'shortlink'),
('honest-review','Đánh giá trải nghiệm','Gửi đánh giá trung thực về trải nghiệm sử dụng. Không bắt buộc phải đánh giá 5 sao.',5,'review');
