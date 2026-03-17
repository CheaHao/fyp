import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)'}
barcode = '9556001090058'

# Test 1: query string
r = requests.post(base + '/product/saraforall-GetProductEligible?productBarcode=' + barcode, headers=headers, json={}, timeout=10)
print(f'Query param: {r.status_code}: {r.text[:300]}')

# Test 2: form encoder
r = requests.post(base + '/product/saraforall-GetProductEligible', data={'productBarcode': barcode}, timeout=10)
print(f'Form-encoded: {r.status_code}: {r.text[:300]}')

# Test 3: null body
r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, timeout=10)
print(f'No body: {r.status_code}: {r.text[:300]}')

# Test 4: The working category endpoint - full response
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=headers, json={}, timeout=10)
data = r.json()
cats = data.get('data', [])
print(f'\nsaraforall categories: {len(cats)} categories')
for cat in cats:
    print(f'  id={cat["id"]}, name={cat["categoryName"]}')
    for sub in cat.get('subCategories', [])[:2]:
        print(f'    sub: {sub["subCategoryName"]}')

# Test 5: Try with category ID from the working endpoint
if cats:
    cat_id = cats[0]['id']
    print(f'\nTrying product endpoint with categoryId={cat_id}')
    
    bodies = [
        {'productBarcode': barcode, 'categoryId': cat_id},
        {'CategoryId': cat_id},
        {'categoryId': cat_id},
        {'id': cat_id},
        {'productBarcode': barcode, 'categoryName': cats[0]['categoryName']},
    ]
    for body in bodies:
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=headers, json=body, timeout=10)
        print(f'  {json.dumps(body)[:100]} -> {r.status_code}: {r.text[:200]}')
