const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const dir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dir, { recursive: true });
const db = new Database(path.join(dir, 'faucet.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS claims (
 id TEXT PRIMARY KEY, recipient TEXT NOT NULL, recipient_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL,
 ip TEXT NOT NULL, fingerprint_hash TEXT NOT NULL, status TEXT NOT NULL,
 payout_id TEXT, error_code TEXT, idempotency_key TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS claims_ip_time ON claims(ip, created_at);
CREATE INDEX IF NOT EXISTS claims_fp_time ON claims(fingerprint_hash, created_at);
CREATE INDEX IF NOT EXISTS claims_recipient_time ON claims(recipient_hash, created_at);
CREATE TABLE IF NOT EXISTS abuse_logs (
 id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL,
 ip TEXT NOT NULL, fingerprint_hash TEXT NOT NULL, recipient_hash TEXT NOT NULL,
 reason TEXT NOT NULL, details TEXT NOT NULL
);
`);
const defaults = { rewardAmount: process.env.REWARD_AMOUNT || '1', currency: process.env.REWARD_CURRENCY || 'BTC', cooldownMinutes: process.env.COOLDOWN_MINUTES || '60' };
const insert = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
for (const [k,v] of Object.entries(defaults)) insert.run(k,v);
function getSettings() {
 const rows = db.prepare('SELECT key,value FROM settings').all();
 const out = Object.fromEntries(rows.map(r => [r.key,r.value]));
 return { rewardAmount: Number(out.rewardAmount), currency: out.currency, cooldownMinutes: Number(out.cooldownMinutes) };
}
module.exports = { db, getSettings };
