const http = require('http');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  // Login
  const login = await request(
    {
      hostname: 'localhost',
      port: 3000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'consumer@valuetrack.dev', password: 'Consumer1234!' },
  );

  if (login.status >= 400) {
    console.error('Login failed:', login.status, login.data);
    process.exit(1);
  }

  const token = login.data.accessToken;
  console.log('Login OK, token length:', token.length);

  // Get recommendations
  const recs = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/v1/spending/recommendations',
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  console.log('\nRecommendations status:', recs.status);
  console.log(JSON.stringify(recs.data, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
