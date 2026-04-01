const Database = require('better-sqlite3');
const path = require('path');

// Using path.join ensures it works correctly on both your Mac and the Oracle Linux server
const dbPath = path.join(__dirname, 'wos_data.db');
const db = new Database(dbPath);

// Enable WAL mode (Write-Ahead Logging) 
// This makes SQLite MUCH faster for concurrent Discord bot interactions
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    UNIQUE(discord_id, player_id)
  );

  CREATE TABLE IF NOT EXISTS redemption_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    gift_code TEXT NOT NULL,
    redeemed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(player_id, gift_code)
  );

  CREATE TABLE IF NOT EXISTS failed_redemptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        discord_id TEXT,
        player_id TEXT,
        gift_code TEXT,
        error_type TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

  CREATE INDEX IF NOT EXISTS idx_users_discord ON users (discord_id);
`);

module.exports = db;