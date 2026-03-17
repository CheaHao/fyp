import zipfile, re

with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Find all JSON path accessors ($.field patterns)
jsonpath = set()
for m in re.finditer(rb'\$\.[a-zA-Z_][a-zA-Z0-9_.]*', data):
    jsonpath.add(m.group().decode('ascii'))

print('=== JSON paths (response field accessors) ===')
for s in sorted(jsonpath):
    print(f'  {s}')

# Find quoted field names that look like API fields
print('\n=== Quoted field names ===')
fields = set()
for m in re.finditer(rb'"([a-zA-Z][a-zA-Z0-9_]{2,40})"', data):
    f = m.group(1).decode('ascii')
    # Filter to likely API-related fields
    fl = f.lower()
    if any(t in fl for t in ['product', 'barcode', 'eligible', 'category', 'program', 
                               'merchant', 'recipient', 'mobile', 'token', 'otp',
                               'email', 'name', 'status', 'code', 'message', 'data',
                               'result', 'list', 'latitude', 'longitude', 'address',
                               'state', 'city', 'postcode', 'phone', 'image', 'price']):
        fields.add(f)

for f in sorted(fields):
    print(f'  {f}')
