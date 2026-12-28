const crypto = require('crypto');
const { db } = require('./database');
const hash = value => crypto.createHash('sha256').update(String(value)).digest('hex');
function logAbuse(ip, fp, recipient, reason, details = {}) {
  db.prepare('INSERT INTO abuse_logs(created_at,ip,fingerprint_hash,recipient_hash,reason,details) VALUES(?,?,?,?,?,?)')
    .run(Date.now(), ip, fp, hash(recipient), reason, JSON.stringify(details));
}
function checkLocalRisk({ ip, fingerprint, recipient, cooldownMinutes }) {
  const fpHash = hash(fingerprint), recipientHash = hash(recipient.toLowerCase());
  const cutoff = Date.now() - cooldownMinutes * 60_000;
  const ipCount = db.prepare("SELECT COUNT(*) n FROM claims WHERE ip=? AND created_at>? AND status IN ('paid','pending')").get(ip, cutoff).n;
  const fpCount = db.prepare("SELECT COUNT(*) n FROM claims WHERE fingerprint_hash=? AND created_at>? AND status IN ('paid','pending')").get(fpHash, cutoff).n;
  const recipientRecent = db.prepare("SELECT id FROM claims WHERE recipient_hash=? AND created_at>? AND status IN ('paid','pending') LIMIT 1").get(recipientHash, cutoff);
  if (ipCount > 0) { logAbuse(ip,fpHash,recipient,'repeat_ip_in_cooldown',{ipCount}); return { ok:false, reason:'This network has already claimed during the cooldown.' }; }
  if (fpCount > 0) { logAbuse(ip,fpHash,recipient,'repeat_browser_fingerprint',{fpCount}); return { ok:false, reason:'This browser has already claimed during the cooldown.' }; }
  if (recipientRecent) { logAbuse(ip,fpHash,recipient,'repeat_recipient_in_cooldown'); return { ok:false, reason:'This FaucetPay account has already claimed during the cooldown.' }; }
  return { ok:true, fpHash, recipientHash };
}
module.exports = { hash, logAbuse, checkLocalRisk };
