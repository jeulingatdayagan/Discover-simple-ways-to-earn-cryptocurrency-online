const express = require('express');
const router = express.Router();
const { getCurrencies } = require('../faucetpay');
router.get('/', async (_req,res) => {
  try { const data = await getCurrencies(); res.json({ currencies: data.currencies || [] }); }
  catch { res.status(503).json({ error:'Currency list is temporarily unavailable.' }); }
});
module.exports = router;
