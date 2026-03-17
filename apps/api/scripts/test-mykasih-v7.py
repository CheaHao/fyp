import requests, http.client, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
h = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'}
barcode = '9556001090058'

# Compare endpoints
print('Category with empty JSON:')
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=h, json={}, timeout=10)
print(f'  {r.status_code}')

print('Product with empty JSON:')
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json={}, timeout=10)
print(f'  {r.status_code}: {r.text[:200]}')

print('Product with barcode:')
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json={"productBarcode": barcode}, timeout=10)
print(f'  {r.status_code}: {r.text[:200]}')

# Non-existent endpoint for comparison
print('Non-existent path:')
r = requests.post(base + '/product/saraforall-DOESNOTEXIST', headers=h, json={}, timeout=10)
print(f'  {r.status_code}: {r.text[:200]}')

# Raw HTTPS to rule out requests library issues
print('\nRaw HTTPS connection:')
conn = http.client.HTTPSConnection('wms.dialogasia.com', timeout=10)
body_str = json.dumps({"productBarcode": barcode})
conn.request('POST', '/api/mobile-svc/product/saraforall-GetProductEligible', 
             body=body_str.encode('utf-8'),
             headers={'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)',
                      'Content-Length': str(len(body_str))})
resp = conn.getresponse()
data = resp.read().decode()
print(f'  Status: {resp.status}')
print(f'  Body: {data[:200]}')
conn.close()

# Maybe we need to add an Accept header
print('\nWith Accept header:')
h_accept = {**h, 'Accept': 'application/json'}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h_accept, 
                   json={"productBarcode": barcode}, timeout=10)
print(f'  {r.status_code}: {r.text[:200]}')

# Try OPTIONS to get CORS info
print('\nOPTIONS:')
r = requests.options(base + '/product/saraforall-GetProductEligible', timeout=10)
print(f'  {r.status_code}')
for k,v in r.headers.items():
    if 'allow' in k.lower() or 'cors' in k.lower() or 'method' in k.lower():
        print(f'  {k}: {v}')
