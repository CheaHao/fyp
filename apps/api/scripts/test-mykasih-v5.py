import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
barcode = '9556001090058'

# The Flutter app sends Dart/3.5 user-agent and specific headers
# Let me try mimicking the exact Flutter HTTP client behavior

# Test with exact Flutter/Dart HTTP headers
headers_dart = {
    'Content-Type': 'application/json; charset=utf-8',
    'User-Agent': 'Dart/3.5 (dart:io)',
    'Accept-Encoding': 'gzip',
    'Accept': '*/*',
}

# Maybe the body needs ALL the state variable fields
print("=== Test: Body with all state vars ===")
body = {
    "productBarcode": barcode,
    "programID": "00000000-0000-0000-0000-000000000000",
    "recipientId": "00000000-0000-0000-0000-000000000000",
    "deviceId": "emulator-5554",
    "isSaraForAll": True,
}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers_dart, json=body, timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')

# Maybe different Content-Type
print("\n=== Test: application/json without charset ===")
h2 = {**headers_dart, 'Content-Type': 'application/json'}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h2, 
                   data=json.dumps({"productBarcode": barcode}), timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')

# Maybe the API gateway needs specific host header
print("\n=== Test: With explicit Host header ===")
h3 = {**headers_dart, 'Host': 'wms.dialogasia.com'}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h3, 
                   json={"productBarcode": barcode}, timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')

# Try to get verbose error
print("\n=== Test: Completely wrong type to trigger detailed validation ===")
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers_dart, 
                   json={"productBarcode": 12345}, timeout=10)
print(f'  int barcode: {r.status_code}: {r.text[:300]}')

r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers_dart, 
                   json={"productBarcode": True}, timeout=10)
print(f'  bool barcode: {r.status_code}: {r.text[:300]}')

r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers_dart, 
                   json={"productBarcode": None}, timeout=10)
print(f'  null barcode: {r.status_code}: {r.text[:300]}')

# Maybe the endpoint path casing matters
print("\n=== Test: Different URL casings ===")
paths = [
    '/product/saraforall-getproducteligible',
    '/product/Saraforall-GetProductEligible',
    '/product/SaraForAll-GetProductEligible',
    '/Product/saraforall-GetProductEligible',
]
for path in paths:
    r = requests.post(base + path, headers=headers_dart, json={"productBarcode": barcode}, timeout=10)
    print(f'  {path}: {r.status_code}')

# The key insight: maybe we need to call GetMerchantPrograms first to get the real programID  
print("\n=== Test: GetMerchantProgramsCall endpoint ===")
# This endpoint isn't in our URL list - search for it
endpoints_to_try = [
    '/merchant/GetMerchantPrograms',
    '/merchant/programs',
    '/merchant/list',
    '/application/list',
]
for ep in endpoints_to_try:
    r = requests.post(base + ep, headers=headers_dart, json={}, timeout=10)
    print(f'  POST {ep}: {r.status_code}: {r.text[:200]}')

# Maybe the announcement/public-list gives us a programID
print("\n=== Test: announcement/public-list with device info ===")
body = {
    "Brand": "google",
    "Model": "sdk_gphone64_x86_64",
    "OSType": "android",
    "OSVersion": "14",
    "deviceId": "emulator-5554",
    "versionCode": "1.0.26"
}
r = requests.post(base + '/announcement/public-list', headers=headers_dart, json=body, timeout=10)
print(f'  {r.status_code}: {r.text[:500]}')

# Maybe CheckNewRelease needs version info
print("\n=== Test: CheckNewRelease ===")
body = {"versionCode": "1.0.26"}
r = requests.post(base + '/app/CheckNewRelease', headers=headers_dart, json=body, timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')

body = {"versionCode": 26}
r = requests.post(base + '/app/CheckNewRelease', headers=headers_dart, json=body, timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')
