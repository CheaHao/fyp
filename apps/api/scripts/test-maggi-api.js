require('dotenv').config({ path: '../../.env' });
const crypto = require('crypto');

function base64Url(input) {
  return Buffer.from(input).toString('base64').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}

function signJwt(payload, secret) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64')
    .replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
  return `${header}.${body}.${sig}`;
}

async function main() {
  const now = Math.floor(Date.now() / 1000);
  const token = signJwt({
    sub: '00000000-0000-0000-0000-000000000001',
    email: 'admin@valuetrack.local',
    role: 'admin',
    type: 'access',
    iat: now,
    exp: now + 900,
  }, process.env.JWT_SECRET);

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const productId = '96816195-0445-47ce-b6d3-611b349669d9';

  // Calculate same dates as the mobile app
  const today = new Date();
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const startDate = thirtyDaysAgo.toISOString().split('T')[0];
  const endDate = today.toISOString().split('T')[0];

  console.log('Date range:', startDate, 'to', endDate);

  // 1. Price history daily
  const histUrl = `http://localhost:3000/api/v1/price-histories/daily?productId=${productId}&startDate=${startDate}&endDate=${endDate}`;
  const histRes = await fetch(histUrl, { headers });
  const histData = await histRes.json();
  console.log('\n--- PRICE HISTORY ---');
  console.log('Status:', histRes.status);
  console.log('Rows:', histData?.data?.length ?? 0);
  if (histData?.data?.length > 0) {
    console.log('First row:', histData.data[0]);
    console.log('Last row:', histData.data[histData.data.length - 1]);
  } else {
    console.log('Response:', JSON.stringify(histData));
  }

  // 2. Predictions
  const predUrl = `http://localhost:3000/api/v1/price-predictions/product/${productId}`;
  const predRes = await fetch(predUrl, { headers });
  const predData = await predRes.json();
  console.log('\n--- PREDICTIONS ---');
  console.log('Status:', predRes.status);
  console.log('Rows:', predData?.data?.length ?? 0);
  if (predData?.data?.length > 0) {
    predData.data.forEach(p => {
      console.log(`  horizon=${p.horizonDays}d yhat=${p.yhat} pctChange=${p.pctChange} targetDate=${p.targetDate}`);
    });
  } else {
    console.log('Response:', JSON.stringify(predData));
  }
}

main().catch(console.error);
