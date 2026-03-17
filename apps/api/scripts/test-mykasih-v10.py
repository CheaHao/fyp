import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
h = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'}
merchant_id = '14465520-4628-4b79-ba24-f8bd6ffc3159'
guid = 'f16f715d-1504-42ad-8d8c-d7a0a87e9a6e'

# Get categories with IDs
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=h, json={}, timeout=10)
cats = r.json()['data']
print('=== Categories ===')
for c in cats:
    print(f'  {c["id"]} : {c["categoryName"]}')

# Try product endpoint with categoryId field
print('\n=== Try with categoryId ===')
cat_id = cats[0]['id']  # SCHOOL SUPPLIES
rice_cat = next((c for c in cats if 'RICE' in c['categoryName']), None)
if rice_cat:
    cat_id_rice = rice_cat['id']
    print(f'Using RICE category: {cat_id_rice}')
    
    bodies = [
        {'productBarcode': '9556001090058', 'merchantID': merchant_id, 'programID': guid, 'categoryId': cat_id_rice},
        {'productBarcode': '9556001090058', 'merchantID': merchant_id, 'programID': guid, 'productCategoryId': cat_id_rice},
        {'merchantID': merchant_id, 'programID': guid, 'categoryId': cat_id_rice},
        {'merchantID': merchant_id, 'programID': guid, 'productCategoryId': cat_id_rice},
        {'merchantID': merchant_id, 'programID': guid, 'categoryId': cat_id_rice, 'pageNo': 1},
        {'merchantID': merchant_id, 'programID': guid, 'categoryId': cat_id_rice, 'productBarcode': ''},
        {'merchantID': merchant_id, 'programID': guid, 'productCategoryId': cat_id_rice, 'productBarcode': '*'},
    ]
    
    for body in bodies:
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
        if r.status_code == 200:
            d = r.json()
            is_elig = d.get('isEligible')
            data = d.get('data')
            if data:
                print(f'  {r.status_code}: {json.dumps(body)[:60]}')
                print(f'        => ELIGIBLE! Data: {json.dumps(data)[:400]}')
            else:
                print(f'  {r.status_code}: {json.dumps(body)[:60]} => isEligible={is_elig}, data={data}')
        else:
            print(f'  {r.status_code}: {json.dumps(body)[:60]} => {r.text[:60]}')

# Get multiple merchants and try different merchant IDs
print('\n=== Get merchant list ===')
r = requests.post(base + '/merchant/saraforall-list', headers=h, json={'programID': guid}, timeout=10)
merchants = r.json()['data']
print(f'Total merchants: {len(merchants)}')
for m in merchants[:5]:
    print(f'  {m["merchantId"]} : {m["tradingName"]}')

# Try with each of the first 3 merchants
print('\n=== Test with different merchants (Milo barcode) ===')
for m in merchants[:3]:
    body = {'productBarcode': '9556001090058', 'merchantID': m['merchantId'], 'programID': guid}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
    if r.status_code == 200:
        d = r.json()
        print(f'  {m["tradingName"][:30]:30s} => isEligible={d["isEligible"]}, data={d["data"]}')

# Try common rice barcodes
print('\n=== Rice barcodes ===')
rice_barcodes = [
    '9555021500011',  # Jasmine
    '9555021500028',  
    '9555021500035',  
    '9555196003022',  # Cap Rambutan
    '9555022200019',  # Beras Faiza
    '9555019800013',  # Beras Jati
    '9555150300101',  # 
    '9556009700015',  # 
    '9557461300008',  # 
    '9300605072480',  # SunRice
    '8850109050008',  # Thai rice
]
for bc in rice_barcodes:
    body = {'productBarcode': bc, 'merchantID': merchant_id, 'programID': guid}
    r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
    if r.status_code == 200:
        d = r.json()
        if d.get('isEligible'):
            print(f'  {bc} => ELIGIBLE! {json.dumps(d["data"])[:200]}')
        else:
            print(f'  {bc} => not eligible')
    else:
        print(f'  {bc} => {r.status_code}')
