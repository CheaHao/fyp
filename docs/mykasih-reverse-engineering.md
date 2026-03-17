# MyKasih API Reverse Engineering — Full Investigation Log

> **Project:** ValueTrack — Malaysian Price & Aid Tracker  
> **Goal:** Extract product-level eligibility data from the MyKasih mobile app (Malaysian government SARA aid program) without authentication  
> **App:** `com.dialog.mykasih` v1.0.26 — Flutter/FlutterFlow  
> **Backend:** `https://wms.dialogasia.com/api/mobile-svc/` — ASP.NET Web API behind AWS CloudFront  
> **Result:** ✅ Three public endpoints fully cracked — categories, merchants, and **barcode-level eligibility checks** — all without authentication.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Phase 1: Network Interception (mitmproxy)](#2-phase-1-network-interception-mitmproxy)
3. [Phase 2: SSL Unpinning with Frida](#3-phase-2-ssl-unpinning-with-frida)
4. [Phase 3: Flutter BoringSSL Interception](#4-phase-3-flutter-boringssl-interception)
5. [Phase 4: APK Decompilation & Static Analysis](#5-phase-4-apk-decompilation--static-analysis)
6. [Phase 5: Brute-Forcing the Product Endpoint](#6-phase-5-brute-forcing-the-product-endpoint)
7. [Phase 6: Logcat Discovery](#7-phase-6-logcat-discovery)
8. [Phase 7: Binary Field Extraction](#8-phase-7-binary-field-extraction)
9. [Phase 8: GUID Discovery & Merchant Breakthrough](#9-phase-8-guid-discovery--merchant-breakthrough)
10. [Phase 9: The Final Crack](#10-phase-9-the-final-crack)
11. [Final API Reference](#11-final-api-reference)
12. [Key Artifacts](#12-key-artifacts)
13. [Integration Notes](#13-integration-notes)

---

## 1. Problem Statement

ValueTrack tracks Malaysian grocery prices from PriceCatcher (DOSM open data). Products are identified by barcode. The Malaysian government runs **SARA (Skim Agihan Rakyat)** through the **MyKasih** app, where registered recipients can purchase specific government-subsidised products at participating merchants using their MyKad.

**The gap:** PriceCatcher has product barcodes and prices, but no eligibility data. MyKasih has eligibility data but no public API. We need to bridge them — for each barcode in our database, determine if it's SARA-eligible, so users can see which products qualify for government aid.

**Constraint:** No official API documentation exists. The MyKasih app is the only consumer. We need to reverse-engineer the API from the mobile app.

---

## 2. Phase 1: Network Interception (mitmproxy)

### Hypothesis

> The MyKasih app communicates with a backend over HTTPS. If we set up a man-in-the-middle proxy and install our CA certificate on the device, we can intercept and read the API traffic to discover endpoints and request formats.

### Setup

1. **Android Emulator:** Created `Pixel_3a_API_34_extension_level_7_x86_64` with **Google APIs** (not Google Play) — this variant supports `adb root`, which is critical for system-level CA cert installation.

2. **Emulator launch command:**

   ```
   emulator -avd Pixel_3a_API_34_extension_level_7_x86_64 \
     -gpu swiftshader_indirect \
     -writable-system \
     -http-proxy http://10.0.2.2:9092
   ```

   - `-writable-system` enables remounting `/system` for CA cert installation
   - `-http-proxy` routes all traffic through the host machine's proxy
   - `10.0.2.2` is the Android emulator alias for the host machine's `localhost`

3. **System CA Certificate Installation:**

   ```bash
   # Convert mitmproxy cert to Android format
   openssl x509 -inform PEM -subject_hash_old \
     -in ~/.mitmproxy/mitmproxy-ca-cert.pem | head -1
   # Output: c8750f0d

   adb root
   adb remount
   adb push mitmproxy-ca-cert.pem /system/etc/security/cacerts/c8750f0d.0
   adb shell chmod 644 /system/etc/security/cacerts/c8750f0d.0
   adb reboot
   ```

   Android 14 requires system-level CA certs to be trusted by apps. User-installed certs are ignored by default.

4. **mitmproxy Add-on** (`mykasih-capture.py`):
   - Filters requests matching domains: `mykasih.net`, `mykasih.com`, `mykasih.com.my`, `dialogasia.com`
   - Logs full request/response pairs to JSON file
   - Started with: `mitmdump -s mykasih-capture.py --listen-port 9092`

5. **MyKasih APK:** Sideloaded via `adb install` (APK sourced from APKMirror/APKPure).

### Execution

Launched the app while mitmproxy was running. Browsed the app's product listings and "Senarai Barangan" section.

### Findings

- **mitmproxy captured traffic — but only from the system browser and WebView.** The MyKasih app's actual API calls were **not** visible in the proxy output.
- Chrome requests to `dialogasia.com` were captured (the app opens some web content), but the Flutter HTTP client traffic was completely invisible.

### Inference

> The Flutter runtime uses its own HTTP stack (BoringSSL, compiled into `libflutter.so`) and does **not** honour the Android system proxy settings or system CA store. Standard mitmproxy + system CA cert is insufficient for Flutter apps. This is a well-known limitation: Flutter's Dart `HttpClient` compiles BoringSSL statically and manages its own certificate trust chain.

---

## 3. Phase 2: SSL Unpinning with Frida

### Hypothesis

> Frida can inject JavaScript into a running Android process to hook SSL/TLS verification functions at the Java layer. If we replace the `TrustManager` and `HostnameVerifier`, the app will accept our mitmproxy certificate.

### Setup

1. **Frida Server:** Pushed `frida-server-17.8.2-android-x86_64` to `/data/local/tmp/` on the emulator.
2. **SSL Unpin Script** (`mykasih-ssl-unpin.js`): Created a comprehensive Frida script that hooks:
   - `javax.net.ssl.SSLContext.init` — injects a permissive `X509TrustManager`
   - `okhttp3.CertificatePinner.check` — bypasses OkHttp cert pinning
   - `TrustManagerFactory.getTrustManagers` — returns our permissive trust manager
   - `javax.net.ssl.HostnameVerifier.verify` — always returns `true`
   - `WebViewClient.onReceivedSslError` — calls `handler.proceed()`
   - `NetworkSecurityPolicy.isCleartextTrafficPermitted` — always returns `true`

3. **Launch method:**

   ```bash
   # Spawn mode (preferred — hooks before app initializes)
   frida -U -f com.dialog.mykasih -l mykasih-ssl-unpin.js

   # Attach mode (hook running process)
   frida -U -n "MyKasih" -l mykasih-ssl-unpin.js
   ```

### Execution

Ran Frida with the SSL unpin script. All Java-layer hooks were installed successfully:

```
[*] Frida SSL-unpin loaded
[*] SSLContext.init intercepted — injecting permissive TrustManager
[-] OkHttp3 CertificatePinner not found (skip)
[+] TrustManagerFactory hooked
[+] Default HostnameVerifier replaced
[+] WebViewClient SSL error hooked
```

### Findings

- All Java-layer SSL hooks applied successfully.
- **The Flutter app's API traffic was STILL invisible in mitmproxy.**
- The OkHttp3 CertificatePinner was not found — expected, since Flutter doesn't use OkHttp.
- The WebView SSL bypass worked (web content loaded through the proxy), but the actual Dart HTTP client requests bypassed all Java-layer hooks.

### Inference

> Flutter does not use the Android Java TLS stack at all. The Dart runtime links BoringSSL statically into `libflutter.so` as a native shared library. Hooking Java-layer `SSLContext`, `TrustManager`, etc. has **zero effect** on Flutter's network calls. We need to hook at the native level — specifically the BoringSSL functions inside `libflutter.so`.

---

## 4. Phase 3: Flutter BoringSSL Interception

### Hypothesis

> If we hook BoringSSL's `SSL_write` and `SSL_read` functions inside `libflutter.so` at the native level, we can read the raw HTTP requests/responses before encryption — capturing the exact request bodies the app sends.

### Setup

Created two Frida scripts:

1. **`flutter-ssl-bypass.js`** — Tries to find and neuter `ssl_verify_peer_cert` in `libflutter.so`:
   - Enumerates all exports looking for `ssl_verify`, `verify_cert`, `verify_peer` symbols
   - Falls back to pattern scanning in executable memory ranges
   - Searches for string references like `CERTIFICATE_VERIFY_FAILED`, `BAD_CERTIFICATE`
   - Handles both ARM64 and x86_64 architectures

2. **`flutter-ssl-intercept.js`** — Hooks `SSL_write`/`SSL_read` to log traffic:
   - Attaches to `Module.findExportByName('libflutter.so', 'SSL_write')`
   - Filters for traffic containing `dialogasia`, `GetProductEligible`, `saraforall`, `mobile-svc`
   - Logs raw HTTP request/response data

### Execution

```bash
# Attempt 1: Spawn mode
frida -U -f com.dialog.mykasih -l flutter-ssl-intercept.js

# Attempt 2: Attach to running process
adb shell am start -n com.dialog.mykasih/.MainActivity
frida -U -p <PID> -l flutter-ssl-intercept.js

# Attempt 3: Combined SSL bypass + intercept
frida -U -f com.dialog.mykasih \
  -l mykasih-ssl-unpin.js \
  -l flutter-ssl-intercept.js
```

### Findings

```
[!] libflutter.so not loaded yet, retrying in 1s...
[!] libflutter.so not loaded yet, retrying in 1s...
[!] libflutter.so not loaded yet, retrying in 1s...
... (loops forever)
```

- `Process.findModuleByName('libflutter.so')` returned `null` at all times.
- `Process.enumerateModules()` confirmed that **`libflutter.so` was never loaded** into the process memory.
- `libapp.so` (the compiled Dart code) was also not found.

### Root Cause Analysis

The MyKasih APK is distributed as a **split APK** (Android App Bundle format). The base APK contains the Java launcher, and the architecture-specific APK (`split_arm64.apk`) contains `libflutter.so` and `libapp.so`. When installed via `adb install`, the system installs the split APKs as separate packages.

**The critical insight:** Frida's `Process.enumerateModules()` lists loaded shared libraries, but in the split APK scenario, the native libraries are loaded from a different path than Frida expects. The libraries exist on disk at `/data/app/.../split_arm64.apk!/lib/arm64-v8a/libflutter.so` (note the `!` — they're loaded directly from inside the APK zip), but Frida's module enumeration may not resolve them properly due to the zip-in-path loading mechanism.

### Inference

> The Flutter BoringSSL interception approach is a dead end for this particular APK distribution format. The split APK architecture prevents Frida from locating `libflutter.so` in the process memory. Alternative approaches needed:
>
> 1. Repackage the APK into a single APK (complex, risks breaking FlutterFlow)
> 2. Use a different interception strategy entirely
> 3. **Abandon traffic interception and go static analysis — extract API details from the binary itself**
>
> We pivoted to option 3.

---

## 5. Phase 4: APK Decompilation & Static Analysis

### Hypothesis

> Since we can't intercept live traffic, the compiled Dart code in `libapp.so` should still contain string literals — API endpoint URLs, JSON field names, and other constants. We can extract these through binary string analysis without needing to execute the app.

### Setup

1. **Extracted the split APK:**

   ```bash
   adb shell pm path com.dialog.mykasih
   # Found: /data/app/.../split_arm64.apk
   adb pull /data/app/.../split_arm64.apk
   ```

2. **Inspected APK contents:**

   ```bash
   unzip -l split_arm64.apk
   # lib/arm64-v8a/libapp.so  — 9.5 MB (compiled Dart code)
   # lib/arm64-v8a/libflutter.so — 11 MB (Flutter engine)
   ```

3. **URL extraction script** — searched `libapp.so` for URL patterns:
   ```python
   import zipfile, re
   with zipfile.ZipFile('split_arm64.apk', 'r') as z:
       data = z.read('lib/arm64-v8a/libapp.so')
   urls = set()
   for m in re.finditer(rb'https?://[^\x00\x01\x02\x03]+', data):
       urls.add(m.group().decode('ascii', errors='ignore'))
   ```

### Findings — URL Extraction

Extracted **70+ URLs** from the binary. The critical ones:

```
# MyKasih API endpoints (21 total)
https://wms.dialogasia.com/api/mobile-svc/product/saraforall-GetProductEligible
https://wms.dialogasia.com/api/mobile-svc/product/saraforall-GetEligibleProductCategory
https://wms.dialogasia.com/api/mobile-svc/product/GetProductEligible
https://wms.dialogasia.com/api/mobile-svc/product/GetEligibleProductCategory
https://wms.dialogasia.com/api/mobile-svc/merchant/saraforall-list
https://wms.dialogasia.com/api/mobile-svc/merchant/list
https://wms.dialogasia.com/api/mobile-svc/User/GetOTP
https://wms.dialogasia.com/api/mobile-svc/User/Login
https://wms.dialogasia.com/api/mobile-svc/User/RefreshToken
https://wms.dialogasia.com/api/mobile-svc/User/RevokeToken
https://wms.dialogasia.com/api/mobile-svc/User/UpdateFcmToken
https://wms.dialogasia.com/api/mobile-svc/User/UpdateLanguage
https://wms.dialogasia.com/api/mobile-svc/app/CheckNewRelease
https://wms.dialogasia.com/api/mobile-svc/announcement/list
https://wms.dialogasia.com/api/mobile-svc/announcement/public-list
https://wms.dialogasia.com/api/mobile-svc/application/list
https://wms.dialogasia.com/api/mobile-svc/application/reset-pin
https://wms.dialogasia.com/api/mobile-svc/recipient/GetRecipientProfileByMobile
https://wms.dialogasia.com/api/mobile-svc/recipient/AddRecipientEmail
https://wms.dialogasia.com/api/mobile-svc/Notification/GetNotificationByRecipient
https://wms.dialogasia.com/api/mobile-svc/Notification/UpdateIsReadNotification
```

Also found:

- **FlutterFlow marker URLs** (firebase, google analytics, etc.)
- **Dart source paths** confirming FlutterFlow origin: `package:my_kasih/...`
- **FlutterFlow state variable names:** `ff_programID`, `ff_recipientId`, `ff_issaraforall`, `ff_accesstoken`, `ff_refreshtoken`, `ff_mobileTelephone`, etc.

### First API Test — Category Endpoint

```python
r = requests.post(
    'https://wms.dialogasia.com/api/mobile-svc/product/saraforall-GetEligibleProductCategory',
    headers={'Content-Type': 'application/json', 'User-Agent': 'Dart/3.5 (dart:io)'},
    json={}
)
# Status: 200 OK ✅
```

**15 categories returned, 40+ subcategories, completely unauthenticated!** Categories: SCHOOL SUPPLIES, BEVERAGES, CANNED FOOD, HOUSEHOLD CLEANING PRODUCTS, SEASONING, RICE, NOODLES, EGGS, PERSONAL HYGIENE CARE, FLOUR, FROZEN FOODS LOCAL, OTC MEDICINES, BREAD, COOKING OIL, BISCUITS.

### Inference

> The static analysis approach is paying enormous dividends. We now have the complete endpoint map, the base URL, FlutterFlow state variable names (which correspond to API field names), and a working public endpoint. The `saraforall-*` prefix indicates "SARA for All" — the universal subsidy program (vs. targeted SARA which requires recipient authentication). The category endpoint doesn't need auth, which suggests the product eligibility endpoint might also be public — it just needs the correct request body format.

---

## 6. Phase 5: Brute-Forcing the Product Endpoint

### Hypothesis

> The `saraforall-GetProductEligible` endpoint just needs `productBarcode` in the body, similar to how the category endpoint accepts an empty body.

### Execution — 10 Rounds of Systematic Testing

This was the longest and most frustrating phase. **50+ body format combinations** were tested across 10 script iterations (`test-mykasih-product-api.py` through `test-mykasih-v8.py`), all returning the same error:

```json
HTTP 400: {"Message":"The request is invalid.","ModelState":{}}
```

The `ModelState` key is significant — it's from ASP.NET's model validation framework. An empty `ModelState` means the server recognised the endpoint and parsed the body, but one or more **required model properties** were missing. The server simply wouldn't tell us which ones.

#### Round 1: Basic barcode variations (`test-mykasih-product-api.py`)

```python
# All returned 400 "Model State"
{"productBarcode": "9556001090058"}
{"ProductBarcode": "9556001090058"}
{"barcode": "9556001090058"}
{"Barcode": "9556001090058"}
```

**Inference:** `productBarcode` alone is not enough. Additional fields required.

#### Round 2: Query params, form data, method variations (`test-mykasih-product-v2.py`)

```python
POST ?productBarcode=...      → 400
POST form-encoded             → 400
POST with null body           → 400
GET with query params         → 405 Method Not Allowed
PUT, PATCH                    → 405
OPTIONS                       → 200 (useless CORS response)
```

**Inference:** Must be POST with JSON body. The endpoint exists and recognises POST. The issue is purely the body shape.

#### Round 3: Swagger/docs discovery, field enumeration (`test-mykasih-v3.py`)

```python
# Checked for API documentation:
/swagger           → 404
/swagger/index.html → 404
/api-docs           → 404
/openapi.json       → 404
/health             → 404

# Individual field testing — EVERY field returned 400:
productBarcode, ProductBarcode, barcode, Barcode,
programID, ProgramID, programId, ProgramId,
recipientId, RecipientId, categoryId, CategoryId,
merchantID, MerchantID

# Wrapped formats:
{"data": {...}}     → 400
{"request": {...}}  → 400
{"model": {...}}    → 400
[{...}]             → 400
```

**Inference:** No public API docs. No single field satisfies the model. The model requires **multiple fields simultaneously**.

#### Round 4: GUID-format programID, auth headers, category GUID as programID (`test-mykasih-v4.py`)

```python
{"productBarcode": "...", "programID": "<random-uuid>"}  → 400
{"productBarcode": "...", "programID": "00000000-..."}    → 400
{"productBarcode": "...", "programID": "<category-uuid>"} → 400

# With Authorization header:
Authorization: Bearer dummy    → still 400 (not 401)
Authorization: ""              → still 400
```

**Critical inference:** Adding `Authorization: Bearer dummy` did NOT cause a 401 error — this confirms the `saraforall-*` endpoint is truly public (no auth required). The 400 is purely a model validation failure, not an auth issue. We're close but missing required fields.

#### Round 5: Content-Type variations, URL casing, endpoint discovery (`test-mykasih-v5.py`)

```python
Content-Type: application/json                → 400
Content-Type: application/json; charset=utf-8 → 400 (same)
Content-Type: text/plain                      → 415 Unsupported Media Type

# Different URL casings all go to same endpoint:
/product/saraforall-getproducteligible  → 400
/product/Saraforall-GetProductEligible  → 400
/product/SaraForAll-GetProductEligible  → 400

# Attempt to find hidden endpoints:
/merchant/GetMerchantPrograms     → 404
/merchant/programs                → 404
/merchant/list                    → 401 (needs auth)
/application/list                 → 401 (needs auth)
```

**Inference:** ASP.NET routing is case-insensitive. `merchant/list` requires auth, but `merchant/saraforall-list` might be public (parallels the product endpoint pattern).

#### Round 6: Device info fields, CheckNewRelease (`test-mykasih-v6.py`)

```python
# With device info (found in FlutterFlow state vars):
{"productBarcode": "...", "Brand": "google", "Model": "Pixel 7", ...}  → 400
{"productBarcode": "...", "phoneBrand": "google", "phoneModel": "..."}  → 400

# merchant/saraforall-list — all 400:
{"Latitude": 3.1390, "Longitude": 101.6869}  → 400
{"state": "Selangor"}                          → 400

# CheckNewRelease — all 400:
{"versionCode": "1.0.26"}  → 400
{"appVersion": "1.0.26"}   → 400
```

**Inference:** Device info isn't part of the product eligibility model. The merchant endpoint is also 400 with these params — it likely needs a different field too (maybe `programID`?).

#### Round 7: Raw HTTP, Accept header, response comparison (`test-mykasih-v7.py`)

```python
# Used http.client.HTTPSConnection to rule out requests library issues
# Same 400 with raw Python HTTPSConnection
# Used Accept: application/json header — no difference
# Non-existent endpoint returns 404 (confirms 400 means endpoint exists, body wrong)
```

**Inference:** Confirmed the issue is not a Python `requests` library artifact. The endpoint is real, the model is wrong.

#### Round 8: Category GUIDs, subcategory GUIDs, pagination (`test-mykasih-v8.py`)

```python
# Used actual category UUIDs from the working categories endpoint:
{"productCategoryId": "<uuid>"}            → 400
{"categoryId": "<uuid>"}                    → 400
{"productCategoryId": "<uuid>", "pageNo": 1, "pageSize": 10}  → 400
{"skip": 0, "take": 10}                    → 400

# Subcategory testing:
{"productSubCategoryId": "<uuid>"}          → 400

# Important discovery: subcategories have NO id field!
# Keys are only: subCategoryName, subCategoryNameMS
```

**Inference after Round 8:** 50+ combinations exhausted. Every body shape returns 400. We're clearly missing a field that's not inferrable from the endpoint name alone. We need to see the **actual request** the app sends. Time to return to dynamic analysis with a new strategy.

---

## 7. Phase 6: Logcat Discovery

### Hypothesis

> Flutter apps often use debug logging. If the app has a `HttpDebugLogInterceptor` (found in the Dart source paths during decompilation), it might log HTTP requests to Android's logcat. This would bypass the entire SSL interception problem.

### Context

During APK analysis, we found the Dart source path `package:my_kasih/flutter_flow/custom_functions.dart` and references to `HttpDebugLogInterceptor`. FlutterFlow apps in debug mode often log HTTP traffic to the console.

### Execution

```bash
# Clear logcat, restart the app, filter for relevant strings
adb logcat -c
adb shell am force-stop com.dialog.mykasih
adb shell am start -n com.dialog.mykasih/.MainActivity
adb logcat | grep -i "dialogasia\|mobile-svc\|http\|api\|json\|request\|response"
```

### Findings

**Jackpot.** The app logs HTTP request bodies to logcat in debug mode:

```
flutter : HttpDebugLogInterceptor [Request] POST https://wms.dialogasia.com/api/mobile-svc/app/CheckNewRelease
flutter : HttpDebugLogInterceptor [Body] {"applicationName":"MyKasihMobile","os":"android"}
```

This immediately gave us:

1. **CheckNewRelease** exact body: `{"applicationName": "MyKasihMobile", "os": "android"}`
2. **Field naming conventions**: `applicationName` (camelCase), `os` (lowercase)

### Verification

```python
r = requests.post(base + '/app/CheckNewRelease',
    json={"applicationName": "MyKasihMobile", "os": "android"})
# Status: 200 OK ✅
# Response: {"data": {"latestVersion": "...", ...}, "success": true, "error": []}
```

### Inference

> The logcat approach works — the app's HTTP interceptor logs request bodies. However, the app only called `CheckNewRelease` on startup. To see the `GetProductEligible` request body, we'd need to **log in to the app** and navigate to the eligibility check feature, which requires a real Malaysian phone number for OTP. We can't do that. But this confirms the field naming pattern and gives us confidence that the fields extracted from the binary are the real API field names. The key insight: field names in the binary (`"productBarcode"`, `"programID"`, `"merchantID"`) are the **exact** names the API expects.

---

## 8. Phase 7: Binary Field Extraction

### Hypothesis

> The compiled Dart binary `libapp.so` contains string literals for every JSON key used in API calls. If we systematically extract all quoted strings and JSON paths, we can reconstruct the exact model the API expects — without ever seeing a live request.

### Setup — `extract_fields2.py`

```python
import zipfile, re
with zipfile.ZipFile('split_arm64.apk', 'r') as z:
    data = z.read('lib/arm64-v8a/libapp.so')

# 1. Extract JSON path patterns (FlutterFlow response parsers)
for m in re.finditer(rb'\$\.[\w.]+', data):
    print(m.group().decode())

# 2. Extract quoted strings matching API field name patterns
for m in re.finditer(rb'"([a-z][a-zA-Z]{3,30})"', data):
    field = m.group(1).decode()
    # Filter for API-related words...
```

### Findings — JSON Paths (Response Parsing)

These are FlutterFlow's `$.path` expressions used to parse API responses:

```
$.isEligible
$.data.productName
$.data.productCategoryName
$.data.productCategoryId
$.data.recipientId
$.data.id
$.data
$.success
$.error
```

This tells us the response shape: `{"isEligible": bool, "data": {"productName": "...", "productCategoryName": "...", ...}}`

### Findings — JSON Field Names (Request Bodies)

```
"productBarcode"    ← product endpoint
"programID"         ← GUID of the SARA program
"merchantID"        ← GUID of the merchant
"accessToken"       ← auth token
"refreshToken"      ← auth token
"mobileTelephone"   ← phone number
"deviceId"          ← device identifier
"osType"            ← "android"/"ios"
"osVersion"         ← "14" etc.
"fcmToken"          ← Firebase Cloud Messaging token
"identityNumber"    ← MyKad number
"appId"             ← app identifier
"applicationName"   ← "MyKasihMobile"
"type"              ← generic
```

### Context Scanning — Fields Near `GetProductEligible`

Used `deep_search.py` to extract all readable strings within 5000 bytes of `GetProductEligible` in the binary:

```python
for url_part in [b'GetProductEligible']:
    pos = data.find(url_part)
    window = data[max(0, pos-5000) : pos+5000]
    # Extract all quoted strings in window
```

The fields clustered near the product endpoint: `"productBarcode"`, `"programID"`, `"merchantID"`.

### Inference

> **Three fields are co-located near the product eligibility API call in the binary: `productBarcode`, `programID`, and `merchantID`.** The auth-related fields (`accessToken`, `refreshToken`) are separate — they're added as headers, not body fields. The model likely requires exactly these three fields. But we still need valid GUID values for `programID` and `merchantID`.

---

## 9. Phase 8: GUID Discovery & Merchant Breakthrough

### Hypothesis

> The binary should contain hardcoded GUID values — particularly the `programID` for the SARA program, since "SARA for All" is a fixed program, not per-user. If we find the GUID, we can use it directly.

### GUID Extraction

```python
import re
for m in re.finditer(rb'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', data):
    guid = m.group().decode()
    # Get context around each GUID
```

### Findings — Three GUIDs

| GUID                                   | Context in Binary | Purpose             |
| -------------------------------------- | ----------------- | ------------------- |
| `f16f715d-1504-42ad-8d8c-d7a0a87e9a6e` | Near "Sara" text  | **SARA program ID** |
| `436f769e-9361-47b6-b1ff-19a0b8a0d326` | Unknown           | Unknown             |
| `c3a9c8e3-6618-4196-af80-5d4b90dc7a5e` | Unknown           | Unknown             |

The first GUID appeared very close to strings containing "Sara" — almost certainly the `programID` for the SARA For All program.

### Merchant Endpoint Breakthrough

Now testing `merchant/saraforall-list` with the discovered `programID`:

```python
r = requests.post(
    base + '/merchant/saraforall-list',
    headers={'Content-Type': 'application/json; charset=utf-8', 'User-Agent': 'Dart/3.5 (dart:io)'},
    json={"programID": "f16f715d-1504-42ad-8d8c-d7a0a87e9a6e"}
)
# Status: 200 OK ✅
# Returned 8,180 merchants!
```

**Sample merchant:**

```json
{
  "merchantId": "14465520-4628-4b79-ba24-f8bd6ffc3159",
  "tradingName": "Pasar Mini Rizq (Bandar Baru Uda)",
  "address": "...",
  "latitude": 1.5433,
  "longitude": 103.7617,
  "state": "JOHOR"
}
```

### Inference

> `programID` is confirmed as `f16f715d-1504-42ad-8d8c-d7a0a87e9a6e`. The merchant endpoint gives us `merchantId` values. We now have all three required fields for the product endpoint: `productBarcode` (from our database), `merchantID` (from merchant list), and `programID` (from binary). Time to try the magic combination.

---

## 10. Phase 9: The Final Crack

### Hypothesis

> The product eligibility endpoint requires exactly three fields: `productBarcode`, `merchantID`, and `programID`. All three must be present, and GUIDs must be valid format.

### The Winning Request

```python
r = requests.post(
    'https://wms.dialogasia.com/api/mobile-svc/product/saraforall-GetProductEligible',
    headers={
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'Dart/3.5 (dart:io)'
    },
    json={
        "productBarcode": "9556001090058",
        "merchantID": "14465520-4628-4b79-ba24-f8bd6ffc3159",
        "programID": "f16f715d-1504-42ad-8d8c-d7a0a87e9a6e"
    }
)
# Status: 200 OK ✅ ← FIRST TIME EVER after 50+ failed attempts
```

**Response:**

```json
{
  "isEligible": false,
  "data": null,
  "success": true,
  "error": []
}
```

**The 400 wall was broken.** The endpoint now returns 200. This particular barcode (Milo) returned `isEligible: false` — meaning Milo is not registered as a SARA-eligible product.

### Validation — Finding an Eligible Product

Tested many common Malaysian barcodes — most returned `isEligible: false`. Then the user provided barcode `9556755510079`:

```python
r = requests.post(
    base + '/product/saraforall-GetProductEligible',
    json={
        "productBarcode": "9556755510079",
        "merchantID": "14465520-4628-4b79-ba24-f8bd6ffc3159",
        "programID": "f16f715d-1504-42ad-8d8c-d7a0a87e9a6e"
    }
)
```

**Response:**

```json
{
  "isEligible": true,
  "data": {
    "id": "69b46bc9-1788-40c2-b820-68e420251412",
    "productName": "Massimo Favorito Chocolate",
    "productCategoryId": "00000000-0000-0000-0000-000000000000",
    "productCategoryName": "Bread"
  },
  "success": true,
  "error": []
}
```

**Full confirmation: barcode-level eligibility check works, unauthenticated, with product name and category returned.**

### Behavioural Analysis (`test-mykasih-v9.py`)

| Test                                       | Result                                               |
| ------------------------------------------ | ---------------------------------------------------- |
| `programID = "00000000-..."` (nil GUID)    | 400 — Invalid (must be real GUID)                    |
| `programID = "aaaaaaaa-..."` (random GUID) | 200 — Works but may return different results         |
| `merchantID = "00000000-..."` (nil GUID)   | 200 — Works (merchant ID doesn't affect eligibility) |
| `merchantID = "aaaaaaaa-..."` (random)     | 200 — Works (any non-nil GUID accepted)              |
| `productBarcode = ""` (empty string)       | 200 — `isEligible: false, data: null`                |
| `productBarcode = "000"` (short)           | 200 — `isEligible: false, data: null`                |
| Missing `merchantID` field entirely        | 400 — Model State error                              |
| Missing `programID` field entirely         | 400 — Model State error                              |
| Missing `productBarcode` field entirely    | 400 — Model State error                              |

**Key insight:** All three fields are **required** (model validation fails without any one), but `merchantID` value doesn't actually affect the eligibility result — any valid GUID format is accepted. The `programID` must be the real SARA program GUID for meaningful results.

---

## 11. Final API Reference

### Base URL

```
https://wms.dialogasia.com/api/mobile-svc
```

### Headers

```
Content-Type: application/json; charset=utf-8
User-Agent: Dart/3.5 (dart:io)
```

### Key Constants

| Constant           | Value                                  |
| ------------------ | -------------------------------------- |
| SARA Program ID    | `f16f715d-1504-42ad-8d8c-d7a0a87e9a6e` |
| Sample Merchant ID | `14465520-4628-4b79-ba24-f8bd6ffc3159` |

---

### Endpoint 1: Get Eligible Product Categories (PUBLIC)

```
POST /product/saraforall-GetEligibleProductCategory
Body: {} (any valid JSON)
Auth: None required
```

**Response:**

```json
{
  "data": [
    {
      "id": "uuid",
      "categoryName": "BEVERAGES",
      "categoryNameMS": "MINUMAN",
      "receiptShortName": "BEVERAGES",
      "subCategories": [
        { "subCategoryName": "Fresh / UHT Milk", "subCategoryNameMS": "Susu Segar / UHT" }
      ]
    }
  ],
  "success": true,
  "error": []
}
```

**15 categories:** SCHOOL SUPPLIES (35 subs), BEVERAGES (11), CANNED FOOD (9), HOUSEHOLD CLEANING (6), SEASONING (26), RICE (3), NOODLES (3), EGGS (4), PERSONAL HYGIENE (17), FLOUR (16), FROZEN FOODS (11), OTC MEDICINES (6), BREAD (3), COOKING OIL (7), BISCUITS (1).

---

### Endpoint 2: List SARA Merchants (PUBLIC)

```
POST /merchant/saraforall-list
Body: { "programID": "f16f715d-1504-42ad-8d8c-d7a0a87e9a6e" }
Auth: None required
```

**Response:**

```json
{
  "data": [
    {
      "merchantId": "14465520-4628-4b79-ba24-f8bd6ffc3159",
      "tradingName": "Pasar Mini Rizq (Bandar Baru Uda)",
      "address": "...",
      "latitude": 1.5433,
      "longitude": 103.7617,
      "state": "JOHOR"
    }
  ],
  "success": true,
  "error": []
}
```

Returns **8,180 merchants** across all Malaysian states.

---

### Endpoint 3: Check Product Eligibility (PUBLIC)

```
POST /product/saraforall-GetProductEligible
Body: {
  "productBarcode": "9556755510079",
  "merchantID": "14465520-4628-4b79-ba24-f8bd6ffc3159",
  "programID": "f16f715d-1504-42ad-8d8c-d7a0a87e9a6e"
}
Auth: None required
```

**All 3 fields are required.** Omitting any one causes `400 Model State` error.

**Eligible response:**

```json
{
  "isEligible": true,
  "data": {
    "id": "69b46bc9-1788-40c2-b820-68e420251412",
    "productName": "Massimo Favorito Chocolate",
    "productCategoryId": "00000000-0000-0000-0000-000000000000",
    "productCategoryName": "Bread"
  },
  "success": true,
  "error": []
}
```

**Not eligible response:**

```json
{
  "isEligible": false,
  "data": null,
  "success": true,
  "error": []
}
```

### Endpoint 4: Check App Release (PUBLIC)

```
POST /app/CheckNewRelease
Body: { "applicationName": "MyKasihMobile", "os": "android" }
Auth: None required
```

---

### Authenticated Endpoints (not used)

All other endpoints require `Authorization: Bearer <accessToken>` (obtained via OTP → Login flow):

| Endpoint                           | Purpose                    |
| ---------------------------------- | -------------------------- |
| `POST /User/GetOTP`                | Request SMS OTP            |
| `POST /User/Login`                 | Login with OTP             |
| `POST /User/RefreshToken`          | Refresh auth token         |
| `POST /User/RevokeToken`           | Logout                     |
| `POST /product/GetProductEligible` | Non-SARA eligibility check |
| `POST /merchant/list`              | Non-SARA merchant list     |
| `POST /application/list`           | User's aid programs        |
| `POST /announcement/list`          | Announcements              |
| `POST /recipient/...`              | Recipient profile          |
| `POST /Notification/...`           | Notifications              |

---

## 12. Key Artifacts

| File                                     | Purpose                                                      |
| ---------------------------------------- | ------------------------------------------------------------ |
| `scripts/mykasih-capture.py`             | mitmproxy add-on for traffic capture                         |
| `scripts/mykasih-ssl-unpin.js`           | Frida Java-layer SSL bypass                                  |
| `scripts/flutter-ssl-bypass.js`          | Frida BoringSSL verify bypass (didn't work due to split APK) |
| `scripts/flutter-ssl-intercept.js`       | Frida SSL_write/SSL_read hook (didn't work)                  |
| `scripts/mykasih-http-intercept.js`      | Frida HTTP-level hook (OkHttp, URLConnection)                |
| `scripts/mykasih-apk/extract_fields2.py` | Binary field name + JSON path extractor                      |
| `scripts/mykasih-apk/deep_search.py`     | Binary context search around API endpoints                   |
| `scripts/mykasih-apk/split_arm64.apk`    | ARM64 split APK with `libapp.so`                             |
| `scripts/test-mykasih-product-api.py`    | Round 1: basic barcode testing                               |
| `scripts/test-mykasih-product-v2.py`     | Round 2: format variations                                   |
| `scripts/test-mykasih-v2.py`             | Round 3: query/form/wrapped formats                          |
| `scripts/test-mykasih-v3.py`             | Round 4: swagger, field enumeration                          |
| `scripts/test-mykasih-v4.py`             | Round 5: GUID format, auth headers                           |
| `scripts/test-mykasih-v5.py`             | Round 6: headers, URL casing, endpoint exploration           |
| `scripts/test-mykasih-v6.py`             | Round 7: device info fields                                  |
| `scripts/test-mykasih-v7.py`             | Round 8: raw HTTP, Accept header                             |
| `scripts/test-mykasih-v8.py`             | Round 9: category GUIDs, pagination                          |
| `scripts/test-mykasih-v9.py`             | Round 10: post-crack — field sensitivity testing             |
| `scripts/test-mykasih-v10.py`            | Round 11: multi-merchant, rice barcodes                      |
| `docs/mykasih-api.md`                    | Older API reference (partially outdated)                     |

---

## 13. Integration Notes

### For ValueTrack Integration

1. **Bulk Eligibility Check:** Iterate all PriceCatcher barcodes against the product endpoint. Use any valid `merchantID` (e.g., the first one from the merchant list) since it doesn't affect eligibility results.

2. **Rate Limiting:** The API is behind AWS CloudFront. Be respectful — add delays between requests. CloudFront may rate-limit or block if hammered.

3. **Data Storage:** Store results in `aid_product_eligibility` table:
   - `barcode` → product barcode
   - `is_eligible` → boolean
   - `product_name` → from API response (when eligible)
   - `category_name` → from API response
   - `source` → `'MYKASIH_SARA'`
   - `checked_at` → timestamp

4. **Periodic Sync:** Create a BullMQ worker that periodically re-checks barcodes, since eligibility may change as the government updates the program.

5. **Merchant Data:** The 8,180 merchants with GPS coordinates can be used for a store locator feature — "Find nearest SARA participating store."

6. **Category Mapping:** The 15 SARA categories with bilingual names (EN/MS) can be used to enrich the product taxonomy and show which product categories are government-subsidised.

### Known Limitations

- Most common consumer barcodes (Milo, Maggi, Gardenia) returned `isEligible: false` — they may not be registered in the SARA system, or only specific SKUs/pack sizes are eligible.
- No way to enumerate all eligible barcodes — the API only checks individual barcodes.
- The `programID` is hardcoded in the app binary. If it changes in a future app update, we'd need to extract it again.
- No guarantee of API stability — this is an internal mobile API, not a public contract.
