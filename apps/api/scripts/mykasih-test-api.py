import requests, json

base = 'https://wms.dialogasia.com/api/mobile-svc'
headers = {'Content-Type': 'application/json', 'User-Agent': 'MyKasih/1.0.26'}

# Get full categories list
r = requests.post(base + '/product/saraforall-GetEligibleProductCategory', headers=headers, json={}, timeout=10)
data = r.json()

with open('mykasih-sara-categories.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print(f'Status: {r.status_code}')
print(f'Top-level keys: {list(data.keys())}')
if 'data' in data:
    cats = data['data']
    print(f'Number of categories: {len(cats)}')
    for cat in cats:
        subcats = cat.get('subCategories', [])
        print(f'\n  {cat["categoryName"]} / {cat["categoryNameMS"]}')
        print(f'    ID: {cat["id"]}')
        print(f'    Receipt name: {cat.get("receiptShortName", "N/A")}')
        print(f'    Subcategories ({len(subcats)}):')
        for sc in subcats[:5]:
            print(f'      - {sc["subCategoryName"]} / {sc["subCategoryNameMS"]}')
        if len(subcats) > 5:
            print(f'      ... and {len(subcats) - 5} more')
