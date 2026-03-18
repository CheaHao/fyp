"""Probe Midas/Pandan website for API endpoints and structured data."""
import requests, json, re

base = 'https://pandan-jb.estore.midas.com.my'
h = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept': '*/*', 'X-Requested-With': 'XMLHttpRequest'}

# 1. Grab product page and extract routes + structured data
print("=== Fetching product page ===")
r = requests.get(base + '/product/product&product_id=10070000270', headers=h, timeout=15)
html = r.text

routes = sorted(set(re.findall(r'route=([a-zA-Z0-9_/]+)', html)))
print(f"Routes in HTML ({len(routes)}):")
for rt in routes:
    print(f"  {rt}")

# JSON-LD
ld = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html, re.DOTALL)
print(f"\nJSON-LD blocks: {len(ld)}")
for block in ld:
    try:
        d = json.loads(block.strip())
        print(json.dumps(d, indent=2)[:800])
    except:
        print(block[:400])

# 2. Extract barcode/model/price from product page
barcode_match = re.search(r'Barcode[:\s]*(\d{8,14})', html)
model_match = re.search(r'Model[:\s]*(\d+)', html)
print(f"\nBarcode: {barcode_match.group(1) if barcode_match else 'NOT FOUND'}")
print(f"Model: {model_match.group(1) if model_match else 'NOT FOUND'}")

# 3. Check category page for product count / pagination info
print("\n=== Fetching category page (path=2_18) ===")
r2 = requests.get(base + '/product/category&path=2_18', headers=h, timeout=15)
# Check for pagination / product count
count = len(re.findall(r'product_id=\d+', r2.text))
# Find "Showing X to Y of Z" pattern
showing = re.search(r'Showing\s+(\d+)\s+to\s+(\d+)\s+of\s+(\d+)', r2.text)
print(f"Product links on page: {count}")
if showing:
    print(f"Showing: {showing.group(0)}")
else:
    print("No 'Showing X to Y of Z' pattern found")

# 4. Try AJAX endpoints used by the infinite scroll feature
print("\n=== Testing AJAX product load endpoints ===")
ajax_eps = [
    '/index.php?route=journal3/productsBlock&journal3_route=product/category&path=2_18&page=1',
    '/index.php?route=journal3/category&path=2_18&page=1',
    '/index.php?route=journal3/grid&path=2_18',
    '/index.php?route=product/category&path=2_18&page=2',
]
for ep in ajax_eps:
    try:
        r3 = requests.get(base + ep, headers=h, timeout=10, allow_redirects=False)
        txt = r3.text.strip()
        is_json = txt[:1] in ('{', '[')
        print(f"  {r3.status_code} [{len(txt)}b] json={is_json} {ep}")
        if is_json:
            print(f"    {txt[:300]}")
        elif r3.status_code == 200 and len(txt) < 500000:
            # Small HTML response might be a partial/AJAX fragment
            product_ids = re.findall(r'product_id=(\d+)', txt)
            if product_ids:
                print(f"    Contains {len(product_ids)} product_id refs")
    except Exception as e:
        print(f"  ERR: {e}")

# 5. Grab the home page and find main categories
print("\n=== Extracting category tree ===")
r4 = requests.get(base + '/common/home', headers=h, timeout=15)
cats = re.findall(r'product/category&(?:amp;)?path=(\d+(?:_\d+)*)', r4.text)
unique_cats = sorted(set(cats))
print(f"Category paths found ({len(unique_cats)}):")
for c in unique_cats:
    print(f"  path={c}")
