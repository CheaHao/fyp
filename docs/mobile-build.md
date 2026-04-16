# Mobile Build Guide

Builds are handled by **Expo EAS** (Expo Application Services) running on Expo's cloud build servers — nothing is built locally. The workflow file at [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml) triggers an EAS build remotely.

---

## How to Trigger a Build

GitHub repo → **Actions** → **Build Mobile APK** → **Run workflow** → select a **branch** and a **profile** → **Run workflow**.

There are two independent choices:

- **Branch** — which version of the app *code* to build from (`master`, `staging`, or any other branch)
- **Profile** — which *backend* the built APK will talk to (`production` or `preview`)

| Branch | Profile | When to use |
| ------- | --------- | ----------- |
| `master` | `production` | Normal release — stable code → prod backend |
| `staging` | `preview` | Test new features — latest code → staging backend |
| `staging` | `production` | Rare — test new app code against prod data |
| `master` | `preview` | Rare — test stable app code against staging backend |

The build runs on Expo's servers (~10–20 minutes). When done, a download link appears in the EAS dashboard at [expo.dev](https://expo.dev) under your project builds.

---

## Build Profiles

Defined in [apps/mobile/eas.json](../apps/mobile/eas.json):

| Profile      | API URL                                          | Distribution  | Version auto-increment |
| ------------ | ------------------------------------------------ | ------------- | ---------------------- |
| `production` | `https://valuetrack.duckdns.org/api/v1`          | internal      | Yes                    |
| `preview`    | `https://valuetrack-staging.duckdns.org/api/v1`  | internal      | No                     |

### `production`

- Connects to the **production backend** (`178.128.100.139`)
- `autoIncrement: true` — EAS automatically bumps the version code on every build so the APK can be installed over a previous version on Android
- Use this when releasing to testers or end users

### `preview`

- Connects to the **staging backend** (`168.144.106.191`)
- No auto-increment — version stays the same across builds
- `distribution: internal` — APK is distributed via a direct download link, not the Play Store
- Use this when testing new features before merging to `master`

---

## Key Facts

- **Quota:** EAS Free tier allows **30 builds/month**. Each workflow run = 1 build.
- **Platform:** Android only (`.apk`). iOS requires an Apple Developer account ($99/year) — skipped for FYP.
- **Not triggered automatically:** The workflow is `workflow_dispatch` only — it never runs on push. You manually run it when you want a new APK.
- **App ID:** `com.valuetrack.app` (Android package name, defined in `app.json`)
- **EAS Project ID:** `8dc0e5e9-dbcf-4ffe-b237-9e3ef09a745c`
- **Required secret:** `EXPO_TOKEN` must be set in GitHub → Settings → Secrets → Actions. Get it from expo.dev → Account Settings → Access Tokens.

---

## Install the APK

1. Go to [expo.dev](https://expo.dev) → your project → **Builds**
2. Click the completed build → **Download**
3. Send the `.apk` file to the tester's Android device
4. On the device: enable **Install from unknown sources** (Settings → Security) then open the file

---

## Relationship to Backend Deploys

Mobile builds are **independent** of backend deploys:

```
git push master  →  deploy-backend.yml fires  →  API + Worker + Forecast updated on prod VM
                 →  build-mobile.yml does NOT fire  →  APK unchanged
```

You only rebuild the APK when the mobile app code itself changes (UI, features, config). Backend-only changes (API logic, scraping, DB) do not require a new APK.
