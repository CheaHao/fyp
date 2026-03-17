import zipfile, re

with zipfile.ZipFile('mykasih-apk/split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# Look for ALL quoted field names that appear as key-value pair JSON syntax: "field": 
# The pattern "fieldName": " is how FlutterFlow constructs JSON request bodies
json_fields = set()
for m in re.finditer(rb'  "([a-zA-Z][a-zA-Z0-9_]{1,40})": "', data):
    json_fields.add(m.group(1).decode('ascii'))

print("=== JSON body fields (indented key-value pairs) ===")
for f in sorted(json_fields):
    print(f"  {f}")

# Look for FlutterFlow API call class patterns
# FlutterFlow generates classes like MyApiCall with static call() method
# Find all *Call class names
print("\n=== API call class names ===")
call_classes = set()
for m in re.finditer(rb'([A-Z][a-zA-Z]+Call)\b', data):
    call_classes.add(m.group(1).decode('ascii'))
for c in sorted(call_classes):
    print(f"  {c}")

# Search for strings starting with "ff_" - these are FlutterFlow state variables
print("\n=== FlutterFlow state variables (ff_*) ===")
ff_vars = set()
for m in re.finditer(rb'ff_([a-zA-Z][a-zA-Z0-9_]+)', data):
    ff_vars.add('ff_' + m.group(1).decode('ascii'))
for v in sorted(ff_vars):
    print(f"  {v}")
