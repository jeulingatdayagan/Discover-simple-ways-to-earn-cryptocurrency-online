const BASE = 'https://faucetpay.io/api/v2';
async function request(path, body, scope = 'read') {
  // Each key has a separate least-privilege scope. Never log headers or request secrets.
  const envName = scope === 'send' ? 'FAUCETPAY_API_KEY' : scope === 'manage' ? 'FAUCETPAY_MANAGE_API_KEY' : 'FAUCETPAY_READ_API_KEY';
  const key = process.env[envName];
  if (!key) throw new Error(`Missing ${envName}`);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}), signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const e = new Error(data.message || `FaucetPay HTTP ${response.status}`);
      e.status = response.status; e.payload = data; throw e;
    }
    if (data.success === false || (typeof data.status === 'number' && data.status !== 200)) {
      const e = new Error(data.message || 'FaucetPay rejected the request'); e.payload = data; throw e;
    }
    return data.data || data;
  } finally { clearTimeout(timeout); }
}
const getCurrencies = () => request('/currencies', {}, 'read');
const checkAddress = address => request('/check-address', { address }, 'read');
const getBalance = currency => request('/balance', { currency }, 'read');
const getAntiFraudRules = () => request('/anti-fraud/rules', {}, 'manage');
const sendPayout = payload => request('/send', payload, 'send');
module.exports = { getCurrencies, checkAddress, getBalance, getAntiFraudRules, sendPayout };
