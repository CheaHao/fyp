import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
h = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'}
merchant_id = '14465520-4628-4b79-ba24-f8bd6ffc3159'
guid = 'f16f715d-1504-42ad-8d8c-d7a0a87e9a6e'

# Test many common Malaysian barcodes  
barcodes = [
    '9556001090058',  # Milo
    '9556024610202',  # Maggi mee
    '9556011105302',  # Gardenia bread 
    '9555021500011',  # Jasmine rice
    '9556291146257',  # Ayam Brand sardine
    '9555196003022',  # Cap Rambutan rice
    '4902430917889',  # Colgate
    '8888002071032',  # Saji cooking oil
    '9556007020101',  # Milo tin
    '9556174100486',  # Julie's biscuit
    '9556085045101',  # Sunlight 
    '8888002071049',  # Saji oil 2
    '9556007099148',  # Nestle
    '4901011100293',  # Ajinomoto
    '9557015123450',  # Random test
    '0000000000000',  # Zero barcode
    '',               # Empty
    '123',            # Short
]

print('=== Product Eligibility Check ===')
for bc in barcodes:
    body = {'productBarcode': bc, 'merchantID': merchant_id, 'programID': guid}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
    if r.status_code == 200:
        d = r.json()
        eligible = d.get('isEligible')
        data = d.get('data')
        if data:
            print(f'  {bc:20s} => ELIGIBLE! Data: {json.dumps(data)[:300]}')
        else:
            print(f'  {bc:20s} => eligible={eligible}, data={data}')
    else:
        print(f'  {bc:20s} => {r.status_code}: {r.text[:60]}')

# Does programID matter?
print('\n=== Does programID value matter? ===')
test_pids = [guid, '00000000-0000-0000-0000-000000000000', 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee']
for pid in test_pids:
    body = {'productBarcode': '9556001090058', 'merchantID': merchant_id, 'programID': pid}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
    if r.status_code == 200:
        d = r.json()
        print(f'  programID={pid[:8]}... => eligible={d["isEligible"]}, data={d["data"]}')
    else:
        print(f'  programID={pid[:8]}... => {r.status_code}')

# Does merchantID matter?
print('\n=== Does merchantID value matter? ===')
test_mids = [merchant_id, '00000000-0000-0000-0000-000000000000', 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee']
for mid in test_mids:
    body = {'productBarcode': '9556001090058', 'merchantID': mid, 'programID': guid}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
    if r.status_code == 200:
        d = r.json()
        print(f'  merchantID={mid[:8]}... => eligible={d["isEligible"]}, data={d["data"]}')
    else:
        print(f'  merchantID={mid[:8]}... => {r.status_code}')
