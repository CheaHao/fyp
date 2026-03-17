import zipfile, re

with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Search for all occurrences of key strings and extract surrounding context
targets = [b'productBarcode', b'GetProductEligible', b'CheckProductCall', b'programID']

for target in targets:
    print(f"\n=== Searching for: {target.decode()} ===")
    idx = 0
    count = 0
    while True:
        idx = data.find(target, idx)
        if idx == -1:
            break
        count += 1
        # Get context around the match
        start = max(0, idx - 100)
        end = min(len(data), idx + len(target) + 100)
        context = data[start:end]
        
        # Extract readable strings from context
        readable = []
        for m in re.finditer(rb'[\x20-\x7e]{3,}', context):
            readable.append(m.group().decode('ascii', errors='ignore'))
        
        print(f"  Occurrence {count} at offset {idx}:")
        for s in readable:
            print(f"    {s}")
        
        idx += len(target)
    print(f"  Total occurrences: {count}")

# Also search for double-quoted strings that look like JSON keys around API endpoints
print("\n=== All quoted strings within 200 bytes of 'saraforall-GetProductEligible' ===")
target = b'saraforall-GetProductEligible'
idx = data.find(target)
if idx >= 0:
    start = max(0, idx - 300)
    end = min(len(data), idx + len(target) + 300)
    context = data[start:end]
    for m in re.finditer(rb'[\x20-\x7e]{4,}', context):
        s = m.group().decode('ascii', errors='ignore')
        print(f"  {s}")
