import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'}
barcode = '9556001090058'

# From APK: FlutterFlow state vars include Brand, Model, OSType, OSVersion, deviceId
# Maybe these are REQUIRED fields in the request model

print("=== Test: Device info fields ===")
bodies = [
    {"productBarcode": barcode, "Brand": "google", "Model": "Pixel 7", "OSType": "android", "OSVersion": "14", "deviceId": "abc123"},
    {"productBarcode": barcode, "phoneBrand": "google", "phoneModel": "Pixel 7"},
    {"productBarcode": barcode, "PhoneBrand": "google", "PhoneModel": "Pixel 7"},
]
for body in bodies:
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
    print(f'  {list(body.keys())} -> {r.status_code}: {r.text[:150]}')

# Try merchant saraforall-list - maybe IT needs lat/lng AND device info
print("\n=== merchant/saraforall-list with various bodies ===")
merchant_bodies = [
    {"Latitude": 3.1390, "Longitude": 101.6869},
    {"latitude": "3.1390", "longitude": "101.6869"},
    {"Latitude": "3.1390", "Longitude": "101.6869"},
    {"lat": 3.1390, "lng": 101.6869},
    {"Latitude": 3.1390, "Longitude": 101.6869, "state": "Selangor"},
    {"Latitude": 3.1390, "Longitude": 101.6869, "Brand": "google", "Model": "Pixel 7", "OSType": "android"},
]
for body in merchant_bodies:
    r = requests.post(base + '/merchant/saraforall-list', headers=headers, json=body, timeout=10)
    marker = '***' if r.status_code != 400 else ''
    print(f'  {marker} {list(body.keys())} -> {r.status_code}: {r.text[:200]}')

# CheckNewRelease with device info
print("\n=== CheckNewRelease with device info ===")
checknew_bodies = [
    {"versionCode": "1.0.26", "Brand": "google", "Model": "Pixel 7", "OSType": "android", "OSVersion": "14"},
    {"VersionCode": "1.0.26"},
    {"versionCode": 26, "Brand": "google"},
    {"version": "1.0.26"},
    {"appVersion": "1.0.26"},
    {"currentVersion": "1.0.26"},
    {"versionCode": "26"},
]
for body in checknew_bodies:
    r = requests.post(base + '/app/CheckNewRelease', headers=headers, json=body, timeout=10)
    marker = '***' if r.status_code != 400 else ''
    print(f'  {marker} {list(body.keys())} -> {r.status_code}: {r.text[:200]}')

# announcement/public-list 
print("\n=== announcement/public-list ===")
ann_bodies = [
    {"language": "en"},
    {"Language": "en"},
    {"lang": "en"},
    {"programID": "test", "language": "en"},
]
for body in ann_bodies:
    r = requests.post(base + '/announcement/public-list', headers=headers, json=body, timeout=10)
    marker = '***' if r.status_code != 400 else ''
    print(f'  {marker} {list(body.keys())} -> {r.status_code}: {r.text[:200]}')
