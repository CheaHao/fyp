import zipfile, re

with zipfile.ZipFile('mykasih-apk/split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Search for the Dart class/function patterns related to CheckProductCall and API calls
# In Flutter/Dart compiled AOT, method names and class names are embedded as strings
patterns = [
    b'CheckProductCall', b'GetProductEligible', b'ff_issaraforall', 
    b'ff_programID', b'ff_recipientId', b'productBarcode',
    b'CheckProduct', b'_productionApiProvider',
    b'"programID"', b'"recipientId"',
    # Search wider patterns for request body construction
    b'Authorization', b'Bearer',
]

for target in patterns:
    positions = []
    start = 0
    while True:
        pos = data.find(target, start)
        if pos == -1:
            break
        positions.append(pos)
        start = pos + 1
    
    if positions:
        print(f"'{target.decode('ascii', errors='ignore')}' found {len(positions)}x")
        for pos in positions[:2]:
            ctx_start = max(0, pos - 400)
            ctx_end = min(len(data), pos + 400)
            context = data[ctx_start:ctx_end]
            nearby = []
            for m in re.finditer(rb'[\x20-\x7e]{5,}', context):
                nearby.append(m.group().decode('ascii', errors='ignore'))
            for s in nearby:
                if any(kw in s.lower() for kw in ['product', 'barcode', 'eligible', 'program', 
                    'recipient', 'sara', 'check', 'api', 'bearer', 'auth', 'header', 'token',
                    'json', 'body', 'request', 'post', 'mobile', 'param']):
                    print(f"  @{pos}: {s[:200]}")
        print()
