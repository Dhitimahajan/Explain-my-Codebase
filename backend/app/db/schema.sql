CREATE TABLE IF NOT EXISTS repository_history (
 repo_id TEXT PRIMARY KEY,
 repo_name TEXT NOT NULL,
 source_url TEXT NOT NULL,
 total_files INTEGER NOT NULL CHECK(total_files >= 0),
 total_loc INTEGER NOT NULL CHECK(total_loc >= 0),
 analyzed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
PRAGMA user_version = 1;
