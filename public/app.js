const API_BASE = window.FAUCET_API_BASE || ''; // Set to your deployed backend URL if frontend is hosted separately.
const form = document.querySelector('#claimForm');
const button = document.querySelector('#claimButton');
const message = document.querySelector('#message');
const fpInput = document.querySelector('#fingerprint');
// This random browser token is only a friction layer, not a secure hardware fingerprint.
let browserToken = localStorage.getItem('discover_faucet_browser_id');
if (!browserToken) { browserToken = crypto.randomUUID() + crypto.randomUUID(); localStorage.setItem('discover_faucet_browser_id',browserToken); }
fpInput.value = browserToken;
async function loadSettings() {
 try { const r=await fetch(`${API_BASE}/api/public-settings`); if(r.ok){const s=await r.json();document.querySelector('#reward').textContent=`${s.rewardAmount} satoshi`;document.querySelector('#cooldown').textContent=`Every ${s.cooldownMinutes} minutes`;} }
 catch {}
}
// Public settings are also shown with safe defaults until the server endpoint is configured.
loadSettings();
form.addEventListener('submit',async e=>{
 e.preventDefault(); message.className=''; message.textContent='Checking your claim…'; button.disabled=true;
 const token=document.querySelector('[name="cf-turnstile-response"]')?.value || '';
 try {
  const r=await fetch(`${API_BASE}/api/claim`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recipient:document.querySelector('#recipient').value.trim(),fingerprint:browserToken,turnstileToken:token})});
  const data=await r.json(); if(!r.ok) throw new Error(data.error||'Claim failed.');
  message.className='success';message.textContent=data.message;form.reset();fpInput.value=browserToken;
 } catch(err) { message.className='error';message.textContent=err.message; }
 finally { button.disabled=false; if(window.turnstile) window.turnstile.reset(); }
});
