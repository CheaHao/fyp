# MyKasih API Documentation

> Reverse-engineered from MyKasih Android app v1.0.26 (com.dialog.mykasih)
> Flutter app with BoringSSL, backend at wms.dialogasia.com

## Base URL

```
https://wms.dialogasia.com/api/mobile-svc
```

All endpoints use **POST** with `Content-Type: application/json`.

## Response Format

```json
{
  "data": <T>,
  "success": true,
  "error": []
}
```

## Authentication

### 1. Request OTP

```
POST /User/GetOTP
Body: { "MobileTelephone": "+60...", "PhoneBrand": "...", "PhoneModel": "..." }
```

### 2. Login

```
POST /User/Login
Body: { "MobileTelephone": "+60...", "OTP": "123456" }
Response.data: {
  accessToken, refreshToken,
  accessTokenExpiryDateTime, refreshTokenExpiryDateTime,
  recipientId, fullName, identityNumber,
  mobileTelephones, emailVerified, pin, photoUploadFileData
}
```

### 3. Refresh Token

```
POST /User/RefreshToken
Body: { "refreshToken": "..." }
```

### 4. Logout

```
POST /User/RevokeToken
```

Auth header: `Authorization: Bearer <accessToken>`

## Product Endpoints

### Get Eligible Categories (PUBLIC - no auth needed!)

```
POST /product/saraforall-GetEligibleProductCategory
Body: {}
Response.data: [
  {
    id: "uuid",
    categoryName: "BEVERAGES",
    categoryNameMS: "MINUMAN",
    receiptShortName: "BEVERAGES",
    subCategories: [
      { subCategoryName: "Fresh / UHT Milk", subCategoryNameMS: "Susu Segar / UHT" }
    ]
  }
]
```

### Check Product Eligibility (requires auth)

```
POST /product/saraforall-GetProductEligible
Body: { "productBarcode": "9556001090058", "programID": "..." }
Response: { isEligible: true/false, data: { productCategoryName: "..." } }
```

### Regular (non-SARA) variants (require auth)

```
POST /product/GetEligibleProductCategory
POST /product/GetProductEligible
```

## Merchant Endpoints (require auth)

```
POST /merchant/list
POST /merchant/saraforall-list
```

## Other Endpoints

```
POST /announcement/list           (auth)
POST /announcement/public-list    (needs unknown params)
POST /application/list            (auth) -> program details with programId, balance, etc.
POST /application/reset-pin       (auth)
POST /recipient/GetRecipientProfileByMobile  (auth)
POST /recipient/AddRecipientEmail (auth)
POST /Notification/GetNotificationByRecipient (auth)
POST /Notification/UpdateIsReadNotification   (auth)
POST /User/UpdateFcmToken         (auth)
POST /User/UpdateLanguage         (auth)
POST /app/CheckNewRelease         (needs unknown params)
```

## Key Fields from APK

- `productBarcode` - barcode string
- `programID` - UUID of the aid program
- `recipientId` - UUID of the logged-in recipient
- `isEligible` - boolean eligibility flag
- `categoryName` / `categoryNameMS` - EN/BM category names
- `subCategoryName` / `subCategoryNameMS` - EN/BM subcategory names
- `applicationStatus`, `balance`, `programBriefName` - program info

## SARA for All Categories (15 total)

1. SCHOOL SUPPLIES (35 subcategories)
2. BEVERAGES (11)
3. CANNED FOOD (9)
4. HOUSEHOLD CLEANING PRODUCTS (6)
5. SEASONING (26)
6. RICE (3)
7. NOODLES (3)
8. EGGS (4)
9. PERSONAL HYGIENE CARE (17)
10. FLOUR (16)
11. FROZEN FOODS LOCAL (11)
12. OTC MEDICINES (6)
13. BREAD (3)
14. COOKING OIL (7)
15. BISCUITS (1)

## Integration Notes

- The `saraforall-GetEligibleProductCategory` endpoint is open and returns the complete
  category/subcategory tree of SARA-eligible products
- For barcode-level eligibility checks, authentication is required
- Auth requires a real Malaysian mobile number to receive SMS OTP
- The app is built with FlutterFlow and uses BoringSSL (not Java TLS)
