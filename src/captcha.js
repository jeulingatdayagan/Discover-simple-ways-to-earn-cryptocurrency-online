async function verifyTurnstile(token, ip) {
  if (!process.env.TURNSTILE_SECRET_KEY || !token) return false;
  const form = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token });
  if (ip && ip !== 'unknown') form.set('remoteip', ip);
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form,
      signal: AbortSignal.timeout(10000)
    });
    const result = await r.json();
    const allowed = (process.env.TURNSTILE_HOSTNAMES || 'jeulingatdayagan.github.io,localhost').split(',').map(x => x.trim());
    return result.success === true && allowed.includes(result.hostname);
  } catch { return false; } // Fail closed: if CAPTCHA verification is unavailable, no payout.
}
module.exports = { verifyTurnstile };
