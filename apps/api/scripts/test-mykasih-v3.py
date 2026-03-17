import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)'}
barcode = '9556001090058'

# Check for API documentation
print("=== Checking for API docs ===")
for path in ['/swagger', '/swagger/index.html', '/api-docs', '/openapi.json', 
             '/', '/api', '/health', '/api/mobile-svc']:
    try:
        r = requests.get('https://wms.dialogasia.com' + path, timeout=5, allow_redirects=False)
        print(f'  {path}: {r.status_code} ({len(r.text)} bytes)')
        if r.status_code == 200 and len(r.text) < 5000:
            print(f'    -> {r.text[:200]}')
    except:
        pass

# Systematic field testing - send ONE field at a time to find required fields
print("\n=== Testing individual fields ===")
fields_to_try = {
    'productBarcode': barcode,
    'ProductBarcode': barcode,
    'barcode': barcode,
    'Barcode': barcode,
    'programID': 'test',
    'ProgramID': 'test',
    'programId': 'test',
    'ProgramId': 'test',
    'recipientId': 'test',
    'RecipientId': 'test',
    'categoryId': 'f0ff6e9c-dbf7-49ac-b363-97b91fc4386c',
    'CategoryId': 'f0ff6e9c-dbf7-49ac-b363-97b91fc4386c',
    'merchantID': 'test',
    'MerchantID': 'test',
}

# Try each field individually
for field, val in fields_to_try.items():
    body = {field: val}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
    marker = '***' if r.status_code != 400 else ''
    print(f'  {marker} {field}={val[:20]} -> {r.status_code}: {r.text[:100]}')

# Try ALL fields together
print("\n=== All fields together ===")
all_body = {
    'productBarcode': barcode,
    'programID': '',
    'recipientId': '',
    'categoryId': '',
    'merchantID': '',
    'isSaraForAll': True,
}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=all_body, timeout=10)
print(f'  All fields: {r.status_code}: {r.text[:300]}')

# Maybe it wants a wrapping object
print("\n=== Wrapped formats ===")
wraps = [
    {'data': {'productBarcode': barcode}},
    {'request': {'productBarcode': barcode}},
    {'model': {'productBarcode': barcode}},
    [{'productBarcode': barcode}],
    barcode,
]
for body in wraps:
    r = requests.post(base + '/product/saraforall-GetProductEligible', 
                      headers=headers, json=body, timeout=10)
    bstr = json.dumps(body)[:80] if not isinstance(body, str) else body
    print(f'  {bstr} -> {r.status_code}: {r.text[:150]}')

# Maybe the endpoint expects OPTIONS/GET first
print("\n=== Other methods ===")
for method in ['GET', 'PUT', 'PATCH', 'OPTIONS']:
    r = requests.request(method, base + '/product/saraforall-GetProductEligible', 
                         headers=headers, json={'productBarcode': barcode}, timeout=10)
    print(f'  {method}: {r.status_code}: {r.text[:100]}')
