const express = require('express');
const crypto = require('crypto');
const { db, getSettings } = require('../database');
const { verifyTurnstile } = require('../captcha');
const { checkLocalRisk, logAbuse } = require('../antifraud');
const { getCurrencies, checkAddress, getBalance, getAntiFraudRules, sendPayout } = require('../faucetpay');
const router = express.Router();
const claimLimiter = require('express-rate-limit')({ windowMs: 15*60*1000, limit: Number(process.env.IP_RATE_LIMIT_MAX || 5), standardHeaders:true, legacyHeaders:false, message:{error:'Too many attempts. Please wait before trying again.'} });
router.post('/', claimLimiter, async (req,res) => {
  const ip = req.ip || 'unknown';
  const recipient = String(req.body.recipient || '').trim();
  const fingerprint = String(req.body.fingerprint || '');
  const token = String(req.body.turnstileToken || '');
  if (recipient.length < 3 || recipient.length > 190 || !/^[\p{L}\p{N}._@:+-]+$/u.test(recipient) || fingerprint.length < 16 || fingerprint.length > 128) {
    return res.status(400).json({error:'Enter a valid FaucetPay email, username, or address.'});
  }
  const settings = getSettings();
  if (!Number.isSafeInteger(settings.rewardAmount) || settings.rewardAmount < 1 || settings.currency !== 'BTC') return res.status(503).json({error:'Faucet settings are invalid. No payout was sent.'});
  const captchaOK = await verifyTurnstile(token, ip);
  if (!captchaOK) return res.status(403).json({error:'Human verification failed. Please try again.'});
  const risk = checkLocalRisk({ip,fingerprint,recipient,cooldownMinutes:settings.cooldownMinutes});
  if (!risk.ok) return res.status(429).json({error:risk.reason});

  // A stable ID is created once and stored before sending. Unknown network outcomes are NOT auto-retried;
  // if an operator retries manually, they must reuse this same idempotency key.
  const id = crypto.randomUUID();
  const idem = `discover-${id}`;
  db.prepare(`INSERT INTO claims(id,recipient,recipient_hash,created_at,amount,currency,ip,fingerprint_hash,status,idempotency_key)
    VALUES(?,?,?,?,?,?,?,?,?,?)`).run(id,recipient,risk.recipientHash,Date.now(),settings.rewardAmount,settings.currency,ip,risk.fpHash,'pending',idem);
  try {
    // Preflight checks happen before any money-moving call. Unavailable checks mean fail closed.
    const [currencyResult, addressResult, balanceResult, rules] = await Promise.all([
      getCurrencies(), checkAddress(recipient), getBalance(settings.currency), getAntiFraudRules()
    ]);
    if (!Array.isArray(currencyResult.currencies) || !currencyResult.currencies.includes(settings.currency)) throw Object.assign(new Error('BTC is not currently listed as an active FaucetPay currency.'),{code:'CURRENCY_UNAVAILABLE'});
    const addressValid = addressResult && (addressResult.valid === true || addressResult.is_valid === true || addressResult.payout_user_hash || addressResult.user_hash);
    if (!addressValid) throw Object.assign(new Error('This destination is not a verified FaucetPay user.'),{code:'INVALID_ADDRESS'});
    const balance = Number(balanceResult.balance ?? balanceResult.available_balance ?? NaN);
    if (!Number.isFinite(balance) || balance < settings.rewardAmount) throw Object.assign(new Error('The faucet does not currently have enough BTC. Please try later.'),{code:'INSUFFICIENT_BALANCE'});
    // Rules endpoint must be reachable. We do not guess unknown rules response fields or bypass them.
    if (!rules || typeof rules !== 'object') throw Object.assign(new Error('FaucetPay anti-fraud rules could not be confirmed.'),{code:'ANTIFRAUD_UNAVAILABLE'});
    const payout = await sendPayout({ idempotency_key:idem, to:recipient, amount:settings.rewardAmount, currency:'BTC', ip_address:ip });
    db.prepare("UPDATE claims SET status='paid',payout_id=? WHERE id=?").run(String(payout.payout_id || ''),id);
    return res.json({success:true,message:`Success! ${settings.rewardAmount} satoshi BTC has been sent to your FaucetPay account.`,cooldownMinutes:settings.cooldownMinutes});
  } catch (error) {
    const code = error.code || (error.status === 429 ? 'RATE_LIMIT' : 'PAYOUT_FAILED');
    db.prepare('UPDATE claims SET status=?,error_code=? WHERE id=?').run('failed',code,id);
    if (['INVALID_ADDRESS','INSUFFICIENT_BALANCE','ANTIFRAUD_UNAVAILABLE','CURRENCY_UNAVAILABLE'].includes(code)) return res.status(400).json({error:error.message});
    // Do not expose raw upstream response, keys, recipient data, or stack traces.
    return res.status(502).json({error:code === 'RATE_LIMIT' ? 'FaucetPay is rate limiting requests. Please try later.' : 'The payout could not be confirmed. Please contact the faucet administrator before retrying.'});
  }
});
module.exports = router;
