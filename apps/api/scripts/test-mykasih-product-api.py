import requests
import json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)'}

# Common Malaysian product barcodes
barcodes = [
    ('9556001090058', 'Maggi Mee Goreng'),
    ('9556024610042', 'Gardenia bread'),
    ('9555192100035', 'Dutch Lady milk'),
    ('9556174430132', 'Milo'),
    ('9556041124218', "Munchy's"),
    ('9556588026100', "Yeo's"),
    ('4902430916035', 'Colgate'),
    ('8888176025006', 'Ayam Brand'),
    ('9556011003204', 'Beras Cap Rambutan'),
    ('9556108014506', 'Cap Kipas Udang Flour'),
]

print("=== Testing saraforall-GetProductEligible ===\n")
for barcode, name in barcodes:
    body = {'productBarcode': barcode}
    try:
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
        print(f"[{barcode}] {name}")
        print(f"  Status: {r.status_code}")
        print(f"  Response: {r.text[:500]}")
        print()
    except Exception as e:
        print(f"[{barcode}] {name} -> ERROR: {e}\n")

print("\n=== Testing GetProductEligible (auth-required) ===\n")
for barcode, name in barcodes[:2]:
    body = {'productBarcode': barcode}
    try:
        r = requests.post(base + '/product/GetProductEligible', headers=headers, json=body, timeout=10)
        print(f"[{barcode}] {name}")
        print(f"  Status: {r.status_code}")
        print(f"  Response: {r.text[:500]}")
        print()
    except Exception as e:
        print(f"[{barcode}] {name} -> ERROR: {e}\n")

# Try with programID added
print("\n=== saraforall-GetProductEligible with programID ===\n")
for barcode, name in barcodes[:3]:
    body = {'productBarcode': barcode, 'programID': 'SARA'}
    try:
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
        print(f"[{barcode}] {name} (programID=SARA)")
        print(f"  Status: {r.status_code}")
        print(f"  Response: {r.text[:500]}")
        print()
    except Exception as e:
        print(f"[{barcode}] {name} -> ERROR: {e}\n")
