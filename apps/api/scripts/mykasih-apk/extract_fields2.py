import zipfile, re

with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Search for JSON path patterns ($.data.xxx) used by FlutterFlow
paths = set()
for m in re.finditer(rb'\$\.[\w.]+', data):
    paths.add(m.group().decode('ascii'))

print('=== JSON paths (FlutterFlow response parsing) ===')
for p in sorted(paths):
    print(f'  {p}')

# Search for quoted strings that look like JSON field names
print('\n=== Quoted strings (potential JSON fields) ===')
fields = set()
for m in re.finditer(rb'"([a-z][a-zA-Z]{3,30})"', data):
    s = m.group(1).decode('ascii')
    # Filter for likely API field names
    keywords = ['barcode', 'product', 'category', 'page', 'program', 'merchant',
                'recipient', 'token', 'mobile', 'otp', 'pin', 'email', 'device',
                'fcm', 'search', 'keyword', 'notification', 'application', 'sara',
                'eligible', 'list', 'name', 'status', 'amount', 'balance', 'limit',
                'offset', 'skip', 'take', 'count', 'total', 'index', 'number',
                'size', 'id', 'Id', 'ID', 'type', 'code', 'version', 'os']
    for kw in keywords:
        if kw.lower() in s.lower():
            fields.add(s)
            break

for f in sorted(fields):
    print(f'  "{f}"')

# Also search for the HttpDebugLogInterceptor output pattern to find what fields it prints
print('\n=== Strings containing field-like patterns near API calls ===')
# Search specifically near the known API URLs
for url_part in [b'GetProductEligible', b'GetEligibleProductCategory', b'saraforall-list', b'public-list']:
    pos = data.find(url_part)
    if pos >= 0:
        # Look for quoted strings in a wider range
        window_start = max(0, pos - 5000)
        window_end = min(len(data), pos + 5000)
        window = data[window_start:window_end]
        near_fields = set()
        for m in re.finditer(rb'"([a-zA-Z_][a-zA-Z0-9_]{2,25})"', window):
            s = m.group(1).decode('ascii')
            if not s.startswith('_') and not s.endswith('dart'):
                near_fields.add(s)
        print(f'\n  Near {url_part.decode()}:')
        for f in sorted(near_fields):
            print(f'    "{f}"')
