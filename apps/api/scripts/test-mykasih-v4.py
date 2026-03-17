import requests, json, uuid

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)'}
barcode = '9556001090058'  # Maggi

# Approach 1: Maybe field names need to match ASP.NET model exactly
# From APK: "productBarcode" and "programID" are the two JSON keys
# Maybe programID must be a valid GUID, not empty string

test_guid = str(uuid.uuid4())
print("=== Approach 1: GUID-format programID ===")
bodies = [
    {"productBarcode": barcode, "programID": test_guid},
    {"productBarcode": barcode, "programID": "00000000-0000-0000-0000-000000000000"},
    {"ProductBarcode": barcode, "ProgramID": test_guid},
    {"ProductBarcode": barcode, "ProgramID": "00000000-0000-0000-0000-000000000000"},
]
for body in bodies:
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
    print(f'  {json.dumps(body)[:100]} -> {r.status_code}: {r.text[:200]}')

# Approach 2: Maybe it needs Authorization header even if token is empty
print("\n=== Approach 2: With Auth header ===")
auth_headers = {**headers, 'Authorization': 'Bearer dummy'}
body = {"productBarcode": barcode}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=auth_headers, json=body, timeout=10)
print(f'  Bearer dummy: {r.status_code}: {r.text[:200]}')

auth_headers = {**headers, 'Authorization': ''}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=auth_headers, json=body, timeout=10)
print(f'  Empty auth: {r.status_code}: {r.text[:200]}')

# Approach 3: Maybe barcode+programID+recipientId all required as GUIDs  
print("\n=== Approach 3: All GUID fields ===")
body = {
    "productBarcode": barcode,
    "programID": "00000000-0000-0000-0000-000000000000",
    "recipientId": "00000000-0000-0000-0000-000000000000",
}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=auth_headers, json=body, timeout=10)
print(f'  {r.status_code}: {r.text[:300]}')

# Approach 4: Try the category endpoint with programID to see if there's a non-saraforall variant
print("\n=== Approach 4: GetEligibleProductCategory with auth ===")
r = requests.post(base + '/product/GetEligibleProductCategory', headers=headers, json={"programID": test_guid}, timeout=10)
print(f'  GetEligibleProductCategory + guid: {r.status_code}: {r.text[:300]}')

r = requests.post(base + '/product/GetEligibleProductCategory', headers=headers, json={}, timeout=10)
print(f'  GetEligibleProductCategory empty: {r.status_code}: {r.text[:300]}')

# Approach 5: Maybe the endpoint expects a specific program GUID we don't know
# The category response has category IDs - maybe use one as programID?
print("\n=== Approach 5: Using category ID as programID ===")
cat_id = "f0ff6e9c-dbf7-49ac-b363-97b91fc4386c"  # SCHOOL SUPPLIES
body = {"productBarcode": barcode, "programID": cat_id}
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
print(f'  cat_id as programID: {r.status_code}: {r.text[:300]}')

# Approach 6: Check if merchant endpoint gives us program IDs
print("\n=== Approach 6: merchant/saraforall-list ===")
r = requests.post(base + '/merchant/saraforall-list', headers=headers, json={}, timeout=10)
print(f'  empty body: {r.status_code}: {r.text[:300]}')
r = requests.post(base + '/merchant/saraforall-list', headers=headers, json={"state": "Selangor"}, timeout=10)
print(f'  with state: {r.status_code}: {r.text[:300]}')

# Maybe just latitude/longitude
r = requests.post(base + '/merchant/saraforall-list', headers=headers, 
                   json={"latitude": 3.1390, "longitude": 101.6869}, timeout=10)
print(f'  with lat/lng: {r.status_code}: {r.text[:500]}')
