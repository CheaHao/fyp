/**
 * Trigger Forecast API Script
 *
 * A standalone Node.js script that manually triggers a forecast run by calling
 * the NestJS API endpoint:
 *
 *   POST /api/v1/price-predictions/forecast/trigger
 *
 * This endpoint requires admin-level JWT authentication, so the script:
 *   1. Reads JWT_SECRET from ../../.env (via dotenv)
 *   2. Mints a short-lived (15 min) admin JWT token using HS256
 *   3. POSTs to the trigger endpoint with the token in the Authorization header
 *   4. Prints the HTTP status and response body
 *
 * Usage (must run from apps/api/ directory for dotenv path to resolve):
 *   cd apps/api && node scripts/trigger-forecast-api.js
 *
 * What happens after triggering:
 *   - The NestJS API enqueues a job to the BullMQ "forecast" queue in Redis
 *   - The Python forecast worker (apps/forecast/) picks up the job
 *   - Prophet + ETS models are trained for all eligible products
 *   - Predictions are written to the price_predictions table
 *   - The entire pipeline takes ~60-90 seconds for ~72 eligible products
 */
require('dotenv').config({ path: '../../.env' });
const crypto = require('crypto');

/**
 * Encode a string as base64url (RFC 7515).
 * Standard base64 with +→-, /→_, and padding (=) stripped.
 */
function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/**
 * Sign a JWT payload using HS256 (HMAC-SHA256).
 * This is a minimal JWT implementation — just enough to authenticate with
 * the NestJS API without pulling in a full jwt library.
 *
 * @param {object} payload - JWT claims (sub, email, role, iat, exp, etc.)
 * @param {string} secret  - The JWT_SECRET from .env (must match API's config)
 * @returns {string} Signed JWT string (header.payload.signature)
 */
function signJwtHs256(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const encodedHeader = base64Url(JSON.stringify(header));
  const encodedPayload = base64Url(JSON.stringify(payload));
  const unsignedToken = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(unsignedToken)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${unsignedToken}.${signature}`;
}

async function main() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }

  // Mint a short-lived admin token (15 minutes = 900 seconds).
  // Uses a fixed admin UUID as the subject — this matches the seeded admin user.
  const now = Math.floor(Date.now() / 1000);
  const token = signJwtHs256(
    {
      sub: '00000000-0000-0000-0000-000000000001',  // Seeded admin user UUID
      email: 'admin@valuetrack.local',
      role: 'admin',
      type: 'access',
      iat: now,
      exp: now + 900,  // 15-minute expiry
    },
    secret,
  );

  // Call the forecast trigger endpoint.
  // Empty body = forecast ALL active products with default horizons [7, 14, 30].
  // To forecast specific products, send: { "productIds": ["uuid1", "uuid2"] }
  const response = await fetch('http://localhost:3000/api/v1/price-predictions/forecast/trigger', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });

  const text = await response.text();
  console.log('STATUS:', response.status);
  console.log('BODY:', text);

  if (!response.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
