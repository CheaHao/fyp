/**
 * mykasih-analyze.js
 *
 * Reads  scripts/mykasih-captured-apis.json  (produced by mitmproxy)
 * and prints a summary of every unique API endpoint the MyKasih app called.
 *
 * Usage:  node scripts/mykasih-analyze.js
 */

const fs = require('fs');
const path = require('path');

const CAPTURE_FILE = path.join(__dirname, 'mykasih-captured-apis.json');

if (!fs.existsSync(CAPTURE_FILE)) {
  console.error('No capture file found. Run mitmdump first.');
  console.error(`  Expected: ${CAPTURE_FILE}`);
  process.exit(1);
}

const captures = JSON.parse(fs.readFileSync(CAPTURE_FILE, 'utf-8'));
console.log(`\nLoaded ${captures.length} captured request(s)\n`);

// ── 1. Unique endpoints ──────────────────────────────────────────────────────
const endpoints = new Map(); // "METHOD /path" → { count, statuses, sampleResponse }

for (const entry of captures) {
  const url = new URL(entry.url);
  const key = `${entry.method} ${url.pathname}`;

  if (!endpoints.has(key)) {
    endpoints.set(key, {
      count: 0,
      statuses: new Set(),
      sampleUrl: entry.url,
      sampleResponse: null,
    });
  }

  const ep = endpoints.get(key);
  ep.count++;
  ep.statuses.add(entry.status_code);

  // Keep first successful JSON response as sample
  if (!ep.sampleResponse && entry.status_code >= 200 && entry.status_code < 300) {
    const body = entry.response_body;
    if (body && typeof body === 'object') {
      ep.sampleResponse = body;
    } else if (typeof body === 'string') {
      try {
        ep.sampleResponse = JSON.parse(body);
      } catch {
        ep.sampleResponse = body.slice(0, 200);
      }
    }
  }
}

// ── 2. Summary ───────────────────────────────────────────────────────────────
console.log('=== Unique API Endpoints ===\n');

for (const [key, info] of [...endpoints.entries()].sort()) {
  const statuses = [...info.statuses].join(', ');
  console.log(`  ${key}`);
  console.log(`    Hits: ${info.count}   Statuses: ${statuses}`);
  console.log(`    Sample URL: ${info.sampleUrl}`);
  if (info.sampleResponse) {
    const preview = JSON.stringify(info.sampleResponse, null, 2).slice(0, 400);
    console.log(`    Response (preview):\n      ${preview.replace(/\n/g, '\n      ')}`);
  }
  console.log();
}

// ── 3. Identify likely product-list endpoints ────────────────────────────────
console.log('=== Likely Product / Barcode Endpoints ===\n');

const productKeywords = [
  'item',
  'product',
  'barcode',
  'sku',
  'goods',
  'barang',
  'senarai',
  'list',
  'catalog',
  'eligible',
];

for (const [key, info] of endpoints.entries()) {
  const lower = key.toLowerCase();
  if (productKeywords.some((kw) => lower.includes(kw))) {
    console.log(`  ★ ${key}  (${info.count} hits)`);
    if (info.sampleResponse) {
      console.log(`    Sample:`);
      console.log(
        `    ${JSON.stringify(info.sampleResponse, null, 2).slice(0, 600).replace(/\n/g, '\n    ')}`,
      );
    }
    console.log();
  }
}

// ── 4. Detect auth patterns ──────────────────────────────────────────────────
console.log('=== Auth Patterns Detected ===\n');

const authHeaders = new Set();
for (const entry of captures) {
  for (const [h, v] of Object.entries(entry.request_headers)) {
    const hl = h.toLowerCase();
    if (hl === 'authorization' || hl === 'x-api-key' || hl === 'x-token' || hl === 'cookie') {
      authHeaders.add(`${h}: ${v.slice(0, 50)}...`);
    }
  }
}

if (authHeaders.size === 0) {
  console.log('  No auth headers found (API may be public)\n');
} else {
  for (const h of authHeaders) {
    console.log(`  ${h}`);
  }
  console.log();
}

console.log('Done. Use the identified endpoints to build the MyKasih integration.');
