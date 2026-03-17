import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
h = {'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'}

# Step 1: Get categories and their GUIDs
print('=== Getting categories ===')
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=h, json={}, timeout=10)
cats = r.json()
print(f'Status: {r.status_code}, Categories: {len(cats.get("data", []))}')

# Extract first category info
if cats.get('data'):
    cat = cats['data'][0]
    cat_id = cat.get('id') or cat.get('Id') or cat.get('categoryId')
    cat_name = cat.get('name') or cat.get('Name') or cat.get('categoryName')
    print(f'First category: {cat_name} -> {cat_id}')
    print(f'Category keys: {list(cat.keys())}')
    # Print full first category
    print(f'Full first cat: {json.dumps(cat, indent=2)[:500]}')
    
    # If there are sub-categories
    sub_cats = cat.get('subCategories') or cat.get('SubCategories') or cat.get('subCategoryList') or []
    if sub_cats:
        sub = sub_cats[0]
        sub_id = sub.get('id') or sub.get('Id')
        sub_name = sub.get('name') or sub.get('Name')
        print(f'First sub-category: {sub_name} -> {sub_id}')
        print(f'Sub-cat keys: {list(sub.keys())}')

    # Step 2: Try product endpoint with category ID
    print('\n=== Testing product endpoint with category GUIDs ===')
    
    # Test with various field names using the ACTUAL category GUID
    test_bodies = [
        {'productCategoryId': cat_id},
        {'ProductCategoryId': cat_id},
        {'categoryId': cat_id},
        {'CategoryId': cat_id},
        {'category_id': cat_id},
        {'productCategoryID': cat_id},
        {'id': cat_id},
        {'Id': cat_id},
        {'eligibleProductCategoryId': cat_id},
        {'EligibleProductCategoryId': cat_id},
    ]
    
    for body in test_bodies:
        key = list(body.keys())[0]
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
        status_text = r.text[:100] if r.status_code != 200 else f'OK ({len(r.text)} bytes)'
        print(f'  {key}: {r.status_code} - {status_text}')

    # Step 3: Try with sub-category ID
    if sub_cats:
        print('\n=== With sub-category ID ===')
        sub_bodies = [
            {'productSubCategoryId': sub_id},
            {'ProductSubCategoryId': sub_id},
            {'subCategoryId': sub_id},
            {'SubCategoryId': sub_id},
        ]
        for body in sub_bodies:
            key = list(body.keys())[0]
            r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
            status_text = r.text[:100] if r.status_code != 200 else f'OK ({len(r.text)} bytes)'
            print(f'  {key}: {r.status_code} - {status_text}')

    # Step 4: Try combinations
    print('\n=== Combinations ===')
    combo_bodies = [
        {'productCategoryId': cat_id, 'pageNo': 1},
        {'productCategoryId': cat_id, 'pageNo': 1, 'pageSize': 10},
        {'productCategoryId': cat_id, 'productBarcode': ''},
        {'categoryId': cat_id, 'searchText': ''},
        {'productCategoryId': cat_id, 'productSubCategoryId': sub_id if sub_cats else ''},
        {'categoryId': cat_id, 'pageNumber': 1, 'pageSize': 10},
        {'productCategoryId': cat_id, 'keyword': ''},
    ]
    for body in combo_bodies:
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
        status_text = r.text[:100] if r.status_code != 200 else f'OK ({len(r.text)} bytes)'
        print(f'  {json.dumps(body)[:80]}: {r.status_code} - {status_text}')

    # Step 5: Try with pagination - maybe that's required
    print('\n=== Pagination params only ===')
    page_bodies = [
        {'pageNo': 1},
        {'PageNo': 1},
        {'page': 1},
        {'Page': 1},
        {'pageNumber': 1},
        {'PageNumber': 1},
        {'pageIndex': 0},
        {'PageIndex': 0},
        {'skip': 0, 'take': 10},
        {'Skip': 0, 'Take': 10},
        {'offset': 0, 'limit': 10},
    ]
    for body in page_bodies:
        key = list(body.keys())[0]
        r = requests.post(base + '/product/saraforall-GetProductEligible', headers=h, json=body, timeout=10)
        status_text = r.text[:100] if r.status_code != 200 else f'OK ({len(r.text)} bytes)'
        print(f'  {json.dumps(body)}: {r.status_code} - {status_text}')
else:
    print('No category data!')
