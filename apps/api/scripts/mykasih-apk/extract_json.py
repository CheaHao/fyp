import zipfile, re

with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

strings = []
for m in re.finditer(rb'[\x20-\x7e]{10,}', data):
    strings.append(m.group().decode('ascii', errors='ignore'))

found = set()
for s in strings:
    # JSON objects
    if s.startswith('{') and ':' in s:
        found.add(s)
    # Request field patterns
    sl = s.lower()
    targets = ['"mobileno', '"mobile"', '"phoneno', '"phone"', 
               '"otp":', '"barcode":', '"email":', '"password":',
               '"programid":', '"recipientid":', '"productbarcode"']
    if any(t in sl for t in targets):
        found.add(s)

for s in sorted(found):
    print(s[:300])
