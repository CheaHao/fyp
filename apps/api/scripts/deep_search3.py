import zipfile, re

with zipfile.ZipFile('mykasih-apk/split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Focus on the area around "productBarcode" and CheckProductCall
# The request body format needs productBarcode + probably programID

# Search around "Bearer" at 665634 - this is near BarcodeResultScreen, the screen
# that shows barcode scan results. It likely constructs the API request with Authorization header.
for area_name, pos in [
    ('Bearer near BarcodeResult', 665634),
    ('productBarcode', 852307),
    ('CheckProductCall', 902336),
    ('programID json template', 328265),
    ('programID near merchant/list', 355942),
    ('saraforall GetProductEligible', 613134),
    ('GetProductEligible (auth)', 706902),
]:
    ctx_start = max(0, pos - 1000)
    ctx_end = min(len(data), pos + 1000)
    context = data[ctx_start:ctx_end]
    nearby = []
    for m in re.finditer(rb'[\x20-\x7e]{4,}', context):
        s = m.group().decode('ascii', errors='ignore')
        sl = s.lower()
        if any(kw in sl for kw in ['product', 'barcode', 'eligible', 'program', 
            'recipient', 'sara', 'check', 'bearer', 'auth', 'token', 'http',
            'json', 'body', 'param', 'call', 'api', 'mobile', 'request',
            'header', 'content', 'serial', 'merchant', 'categor', 
            'refreshtoken', 'accesstoken', 'uri', 'url']):
            nearby.append(s)
    
    print(f"=== {area_name} (@{pos}) ===")
    for s in nearby:
        print(f"  {s[:200]}")
    print()

# Also look for "serializeParam" calls near the API call functions
# This is FlutterFlow's parameter serialization
print("=== serializeParam occurrences ===")
start_pos = 0
count = 0
while count < 10:
    pos = data.find(b'serializeParam', start_pos)
    if pos == -1:
        break
    ctx = data[max(0,pos-300):pos+300]
    nearby = []
    for m in re.finditer(rb'[\x20-\x7e]{5,}', ctx):
        s = m.group().decode('ascii', errors='ignore')
        if any(kw in s.lower() for kw in ['product', 'barcode', 'program', 'recipient', 'merchant',
            'param', 'serial', 'eligible', 'sara', 'api', 'mobile-svc']):
            nearby.append(s)
    if nearby:
        print(f"  @{pos}:")
        for s in nearby:
            print(f"    {s}")
    start_pos = pos + 1
    count += 1
