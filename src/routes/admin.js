const express = require('express');
const { db, getSettings } = require('../database');
const { getCurrencies, checkAddress, getBalance, getAntiFraudRules, sendPayout } = require('../faucetpay');
const router = express.Router();
function auth(req,res,next) {
 const supplied = req.get('x-admin-token') || '';
 const expected = process.env.ADMIN_TOKEN || '';
 const crypto = require('crypto');
 if (!expected || supplied.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))) return res.status(401).json({error:'Unauthorized'});
 next();
}
router.use(auth);
router.get('/settings', (_req,res) => res.json(getSettings()));
router.put('/settings', (req,res) => {
 const amount = Number(req.body.rewardAmount), cooldown = Number(req.body.cooldownMinutes);
 if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000 || !Number.isInteger(cooldown) || cooldown < 5 || cooldown > 10080 || req.body.currency !== 'BTC') return res.status(400).json({error:'Reward must be 1–100000 satoshis, currency BTC, cooldown 5–10080 minutes.'});
 const set = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
 set.run('rewardAmount',String(amount)); set.run('cooldownMinutes',String(cooldown)); set.run('currency','BTC');
 res.json({success:true,settings:getSettings()});
});
router.get('/claims', (req,res) => {
 const limit = Math.min(200,Math.max(1,Number(req.query.limit)||50));
 const rows = db.prepare('SELECT id,recipient,created_at,amount,currency,ip,fingerprint_hash,status,payout_id,error_code FROM claims ORDER BY created_at DESC LIMIT ?').all(limit);
 res.json({claims:rows});
});

router.post('/retry/:id', async (req,res) => {
 const claim = db.prepare("SELECT * FROM claims WHERE id=? AND status IN ('failed','pending')").get(req.params.id);
 if (!claim) return res.status(404).json({error:'No retryable claim found.'});
 try {
  // Retry only the same logical payout with its ORIGINAL idempotency key.
  // FaucetPay deduplicates this key, preventing a second payment if the first response was lost.
  const [currencies,address,balance,rules] = await Promise.all([getCurrencies(),checkAddress(claim.recipient),getBalance(claim.currency),getAntiFraudRules()]);
  const valid = address && (address.valid === true || address.is_valid === true || address.payout_user_hash || address.user_hash);
  if (!Array.isArray(currencies.currencies) || !currencies.currencies.includes(claim.currency) || !valid || !rules || Number(balance.balance ?? balance.available_balance ?? NaN) < claim.amount) return res.status(409).json({error:'Preflight checks did not pass. No retry was sent.'});
  const result = await sendPayout({idempotency_key:claim.idempotency_key,to:claim.recipient,amount:claim.amount,currency:claim.currency,ip_address:claim.ip});
  db.prepare("UPDATE claims SET status='paid',payout_id=?,error_code=NULL WHERE id=?").run(String(result.payout_id || ''),claim.id);
  res.json({success:true,message:'Retry confirmed. The original idempotency key was reused.'});
 } catch (_e) { res.status(502).json({error:'Retry was not confirmed. Keep this claim on hold and review FaucetPay before taking further action.'}); }
});

router.get('/abuse', (req,res) => {
 const limit = Math.min(200,Math.max(1,Number(req.query.limit)||50));
 res.json({events:db.prepare('SELECT * FROM abuse_logs ORDER BY created_at DESC LIMIT ?').all(limit)});
});
module.exports = router;
