# Mobile Build & CI/CD

## Build Profiles

Defined in [apps/mobile/eas.json](../apps/mobile/eas.json), there are three EAS build profiles:

| Profile | Distribution | API URL | Use Case |
|---|---|---|---|
| `development` | `internal` | (none — local) | Local dev client builds |
| `preview` | `internal` | `valuetrack-staging.duckdns.org/api/v1` | Staging APK, internal distribution |
| `production` | store | `valuetrack.duckdns.org/api/v1` | Play Store release, auto-increments version |

## How the Profile Determines Staging vs Production

The `env` block in each profile bakes `EXPO_PUBLIC_API_URL` **into the binary at build time**. The app code is identical across all profiles — the only difference is the API endpoint hardcoded into the APK.

```json
"preview":    { "env": { "EXPO_PUBLIC_API_URL": "https://valuetrack-staging.duckdns.org/api/v1" } }
"production": { "env": { "EXPO_PUBLIC_API_URL": "https://valuetrack.duckdns.org/api/v1" } }
```

There is no runtime switching — the correct API URL is determined entirely by which profile was used at build time.

## CI/CD Workflow

Defined in [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml).

### Trigger

Manual only (`workflow_dispatch`) — does **not** auto-trigger on push or merge.

### Inputs

When triggering from the GitHub Actions UI, you select:

1. **Branch** — which branch to check out (e.g. `master`, `staging`)
2. **Profile** — `production` or `preview`

### What the workflow does

1. Checks out the selected branch
2. Installs EAS CLI
3. Runs `eas build --platform android --profile <profile> --non-interactive`

The build executes on **Expo's cloud servers (EAS Build)**, not on the GitHub runner. The runner only invokes EAS CLI using the `EXPO_TOKEN` secret.

### Convention (not enforced)

```
Branch: master  + Profile: production  → production APK for Play Store
Branch: staging + Profile: preview     → staging APK for internal testing
```

> **Warning:** The workflow does not enforce this mapping. Nothing prevents triggering with a mismatched branch and profile (e.g. `staging` branch + `production` profile). This is a manual discipline requirement.

### `development` profile

The `development` profile is excluded from the CI dropdown. It is only used locally:

```bash
cd apps/mobile
eas build --platform android --profile development
```

## Build Flow Summary

```
Manually trigger workflow on GitHub Actions
        │
        ├─ Select branch (master / staging / ...)
        └─ Select profile (production / preview)
                │
                ▼
        GitHub runner checks out branch
                │
                ▼
        EAS CLI invoked with --profile <choice>
                │
                ▼
        EAS cloud builds APK
        (env vars for that profile baked in)
                │
                ├─ preview    → internal APK, hits staging API
                └─ production → store APK, hits prod API, version auto-incremented
```
