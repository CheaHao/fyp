import zipfile, re

with zipfile.ZipFile('mykasih-apk/split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Look for strings near "GetProductEligible" and "saraforall" patterns
# Find positions of key strings
targets = [b'GetProductEligible', b'saraforall', b'productBarcode', b'CheckProduct']
for target in targets:
    positions = []
    start = 0
    while True:
        pos = data.find(target, start)
        if pos == -1:
            break
        positions.append(pos)
        start = pos + 1
    
    print(f"=== '{target.decode()}' found at {len(positions)} positions ===")
    for pos in positions[:5]:
        # Get surrounding context (500 bytes before and after)
        ctx_start = max(0, pos - 200)
        ctx_end = min(len(data), pos + 200)
        context = data[ctx_start:ctx_end]
        # Extract printable strings from context
        nearby = []
        for m in re.finditer(rb'[\x20-\x7e]{4,}', context):
            nearby.append(m.group().decode('ascii', errors='ignore'))
        print(f"  Position {pos}:")
        for s in nearby:
            print(f"    {s}")
        print()
