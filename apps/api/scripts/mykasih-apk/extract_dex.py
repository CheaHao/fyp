import zipfile, re

# Extract classes.dex
with zipfile.ZipFile('base.apk', 'r') as z:
    z.extract('classes.dex', '.')
    info = z.getinfo('classes.dex')
    print(f'Extracted classes.dex: {info.file_size} bytes')

# Search for API-related strings
with open('classes.dex', 'rb') as f:
    data = f.read()

# Find relevant strings
for m in re.finditer(rb'[\x20-\x7e]{10,}', data):
    s = m.group().decode('ascii', errors='ignore')
    sl = s.lower()
    if any(kw in sl for kw in ['dialogasia', 'mykasih', 'mobile-svc', 'productbarcode',
                                 'getproductelig', 'checkproduct', 'saraforall']):
        print(s[:200])
