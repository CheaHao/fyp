import requests
import json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'Dart/3.5 (dart:io)',
    'Accept': 'application/json',
}

# First, get the categories to see the full structure
print("=== Categories (saraforall) ===")
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=headers, json={}, timeout=10)
cats = r.json()
print(json.dumps(cats, indent=2)[:3000])

print("\n\n=== Now try product eligibility with different body formats ===\n")

barcode = '9556001090058'  # Maggi

# Format variations to try
formats = [
    # 1. Just barcode string
    {'productBarcode': barcode},
    # 2. With empty programID  
    {'productBarcode': barcode, 'programID': ''},
    # 3. Barcode in different casing
    {'ProductBarcode': barcode},
    # 4. As "barcode" not "productBarcode"
    {'barcode': barcode},
    # 5. With programID from categories
    {'productBarcode': barcode, 'programID': 'SARA'},
    # 6. Nested in data
    {'data': {'productBarcode': barcode}},
    # 7. As query param style
    {'ProductBarcode': barcode, 'ProgramID': ''},
    # 8. Different field name
    {'Barcode': barcode},
    # 9. With recipientId
    {'productBarcode': barcode, 'recipientId': '', 'programID': ''},
    # 10. Just the barcode as string body
]

for i, body in enumerate(formats):
    r = requests.post(base + '/product/saraforall-GetProductEligible', 
                      headers=headers, json=body, timeout=10)
    status = r.status_code
    resp = r.text[:200]
    result = "OK" if status == 200 else "FAIL"
    print(f"Format {i+1}: {result} ({status}) Body={json.dumps(body)}")
    if status == 200:
        print(f"  Response: {resp}")
    print()

# Also try sending barcode as plain text
r = requests.post(base + '/product/saraforall-GetProductEligible',
                  headers={'Content-Type': 'text/plain', 'User-Agent': 'Dart/3.5 (dart:io)'},
                  data=barcode, timeout=10)
print(f"Plain text: {r.status_code} -> {r.text[:200]}")

# Try as form data
r = requests.post(base + '/product/saraforall-GetProductEligible',
                  data={'productBarcode': barcode}, timeout=10)
print(f"Form data: {r.status_code} -> {r.text[:200]}")

# Try GET with query params
r = requests.get(base + '/product/saraforall-GetProductEligible',
                 params={'productBarcode': barcode}, timeout=10)
print(f"GET query: {r.status_code} -> {r.text[:200]}")
