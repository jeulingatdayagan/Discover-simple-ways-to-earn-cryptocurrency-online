require('dotenv').config();
const required = ['FAUCETPAY_API_KEY','FAUCETPAY_READ_API_KEY','FAUCETPAY_MANAGE_API_KEY','ADMIN_TOKEN','TURNSTILE_SECRET_KEY','TURNSTILE_SITE_KEY'];
function validateEnvironment() {
  const missing = required.filter(k => !process.env[k] || process.env[k].startsWith('replace-with-'));
  if (missing.length) console.warn(`Setup incomplete. Missing environment settings: ${missing.join(', ')}`);
}
module.exports = {
  port: Number(process.env.PORT || 3000),
  publicOrigin: process.env.PUBLIC_ORIGIN || 'https://jeulingatdayagan.github.io',
  siteKey: process.env.TURNSTILE_SITE_KEY || '',
  trustProxy: process.env.TRUST_PROXY === 'true',
  validateEnvironment
};
