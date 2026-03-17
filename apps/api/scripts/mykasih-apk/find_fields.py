import zipfile, re

with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Find PascalCase fields
found = set()
pattern = rb'"([A-Z][a-zA-Z0-9]{2,30})"'
for m in re.finditer(pattern, data):
    f = m.group(1).decode('ascii')
    fl = f.lower()
    if any(t in fl for t in ['product', 'barcode', 'program', 'recipient', 'mobile', 
                               'phone', 'merchant', 'category', 'eligible']):
        found.add(f)

print("PascalCase fields:")
for f in sorted(found):
    print(f"  {f}")

# Also look for all quoted fields near 'productBarcode'
idx = data.find(b'productBarcode')
if idx >= 0:
    context = data[max(0,idx-200):idx+200]
    print(f"\nContext around 'productBarcode':")
    # Find all quoted strings in this context
    for m in re.finditer(rb'"([a-zA-Z_][a-zA-Z0-9_]{1,40})"', context):
        print(f"  {m.group(1).decode('ascii')}")

# Look for CheckProductCall context
idx = data.find(b'CheckProductCall')
if idx >= 0:
    context = data[max(0,idx-500):idx+500]
    print(f"\nContext around 'CheckProductCall':")
    for m in re.finditer(rb'"([a-zA-Z_][a-zA-Z0-9_]{1,40})"', context):
        print(f"  {m.group(1).decode('ascii')}")
    # Also get readable strings
    for m in re.finditer(rb'[\x20-\x7e]{6,}', context):
        s = m.group().decode('ascii', errors='ignore')
        if not s.startswith('_') and not s.startswith('@'):
            print(f"  >> {s}")
