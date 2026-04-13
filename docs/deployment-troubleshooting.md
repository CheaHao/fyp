# Deployment Troubleshooting & Configuration Notes

Real-world issues encountered during deployment and their resolutions.

---

## Vercel: `@valuetrack/web#build` Fails (TypeScript Errors)

### Problem

Vercel CI (Turborepo run) fails at `@valuetrack/web#build` with TypeScript errors:

```
Type error: Property 'delayDuration' does not exist on type 'IntrinsicAttributes & TooltipProviderProps'.
Type error: Argument of type 'string | null' is not assignable to parameter of type 'SetStateAction<string>'.
Type error: Two different types with this name exist, but they are unrelated. [Ref / VoidOrUndefinedOnly]
```

### Root Causes

**1. `@base-ui/react` prop differences from Radix UI**

The project uses `@base-ui/react` (not Radix) for its UI primitives. `@base-ui/react`'s `TooltipProvider` uses `delay` (not `delayDuration`), and `Select.onValueChange` returns `string | null` (not `string`). Code written against Radix conventions will not type-check.

**2. Duplicate `@types/react` versions in the pnpm store**

`apps/mobile` pinned `react@19.1.0` / `@types/react@~19.1.0`, while `apps/web` used `react@19.2.3` / `@types/react@^19`. pnpm kept both versions in the store. When shared packages (e.g. `cmdk`, `@radix-ui/*`) were resolved against different React versions, TypeScript encountered two structurally-incompatible `Ref` / `VoidOrUndefinedOnly` types — producing the "two different types with this name exist" error even on ordinary JSX like `<div>`.

### Resolution

**Fix 1 — Correct `@base-ui/react` prop names:**

- `<TooltipProvider delayDuration={300}>` → `<TooltipProvider delay={300}>`
- `onValueChange` callbacks: guard against `null` — e.g. `v === 'all' || v === null ? '' : v` (or the `v ?? ''` pattern already used elsewhere)

**Fix 2 — Pin a single React version across the monorepo via pnpm overrides:**

In the root `package.json`:

```json
"pnpm": {
  "overrides": {
    "@types/react": "19.2.14",
    "react": "19.2.3",
    "react-dom": "19.2.3"
  }
}
```

Then run `pnpm install` to rewrite the lockfile. This forces every package in the monorepo (including `apps/mobile` and all transitive dependencies) to resolve to a single React version, eliminating the duplicate-type error.

> If `apps/mobile` needs to stay on an older React version for React Native compatibility, remove `react` and `react-dom` from the overrides and only keep `"@types/react": "19.2.14"` — the types are what cause the TypeScript conflict.

---

## Oracle Cloud: ARM Capacity Unavailable (AP-KULAI-2)

### Problem

When creating a `VM.Standard.A1.Flex` instance in `AP-KULAI-2-AD-1`:

```
API Error
Out of capacity for shape VM.Standard.A1.Flex in availability domain AD-1.
```

### Context

- Home region: `AP-KULAI-2` (Malaysia) — **cannot be changed** after account creation
- Only one availability domain: `FHgI:AP-KULAI-2-AD-1` — cannot switch to AD-2/AD-3
- ARM Always Free capacity is shared across all free-tier users in the region and is frequently exhausted

### Resolution

**Step 1 — Create with reduced shape (1 OCPU / 6 GB) to get the VM provisioned:**

On the Create Instance page, edit Shape:

- OCPUs: `1`
- Memory: `6 GB`

This uses the same `VM.Standard.A1.Flex` shape but requests less capacity, which is more likely to succeed.

**Step 2 — After the VM is created, attempt resize:**

1. Go to the instance → **More Actions → Edit Shape**
2. Set OCPUs: `3`, Memory: `18 GB`
3. Instance reboots (~2 minutes), no data lost

> Resize also requires available capacity. If it fails, retry the resize periodically (same as Step 1).

**Step 3 — If resize is unavailable, run on 1 OCPU / 6 GB temporarily:**

Use the staging compose config (lower memory limits) on the production VM until resize succeeds:

In `.env` on the prod VM, override the worker settings:

```
SCRAPE_CONCURRENCY=2
```

And use the staging compose override's reduced heap command (3072 MB instead of 8192 MB) by temporarily pointing to `docker-compose.staging.yml` instead of `docker-compose.prod.yml`. Switch back to `docker-compose.prod.yml` after resize.

**Step 4 — Auto-retry using OCI CLI (recommended over manual clicking):**

Install OCI CLI on Windows (run PowerShell as Administrator):

```powershell
Set-ExecutionPolicy RemoteSigned -Force
irm https://raw.githubusercontent.com/oracle/oci-cli/master/scripts/install/install.ps1 | iex
```

Accept all defaults. Restart PowerShell, then verify:

```powershell
oci --version
```

Configure the CLI:

```powershell
oci setup config
```

Prompts and what to enter:

| Prompt                       | Value                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Config location              | Press Enter (default `C:\Users\cch\.oci\config`)                                 |
| User OCID                    | Console → top-right avatar → **My profile** → copy `ocid1.user...`               |
| Tenancy OCID                 | Console → top-right avatar → **Tenancy: CHEAHAOCHENG** → copy `ocid1.tenancy...` |
| Region                       | `ap-kulaijaya-2`                                                                 |
| Generate new API signing key | Press Enter (yes)                                                                |
| Key directory                | Press Enter (default `C:\Users\cch\.oci`)                                        |
| Key name                     | Press Enter (default `oci_api_key`)                                              |
| Passphrase                   | Press Enter (no passphrase)                                                      |

Upload the generated public key to Oracle Console:

```powershell
Get-Content C:\Users\cch\.oci\oci_api_key_public.pem
```

Copy the full output (from `-----BEGIN PUBLIC KEY-----` to `-----END PUBLIC KEY-----`), then go to Console → top-right avatar → **My profile → API keys → Add API key → Paste a public key** → paste → **Add**.

Verify the CLI works:

```powershell
Get-Content C:\Users\cch\.oci\config   # shows your tenancy OCID
oci iam region list                     # should return a list of regions
```

Get the required OCIDs for the launch command:

```powershell
# Read tenancy OCID from config
Get-Content C:\Users\cch\.oci\config

# Get subnet OCID (replace with your actual tenancy OCID)
oci network subnet list --compartment-id ocid1.tenancy.oc1..xxxxx --all

# Get Ubuntu 24.04 ARM image OCID
oci compute image list --compartment-id ocid1.tenancy.oc1..xxxxx --operating-system "Canonical Ubuntu" --operating-system-version "24.04" --shape "VM.Standard.A1.Flex" --all --query "data[0].id" --raw-output
```

> Do not use angle brackets (`<tenancy-ocid>`) — paste the actual `ocid1.tenancy...` value directly.

Run the auto-retry loop in PowerShell (OCIDs already filled in from setup above):

> **Note:** PowerShell mangles inline JSON strings passed to OCI CLI. Use a temp file for `--shape-config` instead — this is the working approach.

```powershell
# Write shape config to a temp file (avoids PowerShell JSON quoting issues)
'{"ocpus": 1, "memoryInGBs": 6}' | Out-File -FilePath "$env:TEMP\shape.json" -Encoding ascii

$compartmentId = "ocid1.tenancy.oc1..aaaaaaaaspqcbaml5euuy3gifxleknuk4j4wg6x7ydxsxxcbe27cbhs24qvq"
$subnetId      = "ocid1.subnet.oc1.ap-kulai-2.aaaaaaaa3772hiueekoiynelnhvag4xnl7uhbenyhxecalge2uqo4r64n3fa"
$imageId       = "ocid1.image.oc1.ap-kulai-2.aaaaaaaasotzzmff64zswl5p43dvycrzbaaju2kq64wlvktiu6pjyvfmy33a"

while ($true) {
    Write-Host "Trying at $(Get-Date)..."
    try {
        oci compute instance launch `
            --availability-domain "FHgI:AP-KULAI-2-AD-1" `
            --compartment-id $compartmentId `
            --shape "VM.Standard.A1.Flex" `
            --shape-config "file://$env:TEMP\shape.json" `
            --image-id $imageId `
            --subnet-id $subnetId `
            --assign-public-ip true `
            --display-name "valuetrack-prod" `
            --ssh-authorized-keys-file "$env:USERPROFILE\.ssh\valuetrack_deploy.pub"

        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS! Instance created." -ForegroundColor Green
            break
        }
    } catch {}
    Write-Host "No capacity, retrying in 10s..." -ForegroundColor Yellow
    Start-Sleep -Seconds 10
}

Leave it running — it stops automatically once the instance is created.

- Capacity frees up unpredictably; best times to try are **2–4 AM MYT (UTC+8)**
- Most users in Southeast Asian regions get capacity within a few hours to 1 day

---

## Oracle Cloud: VCN Has No Subnets

### Problem

After creating a VCN manually (not via Wizard), the Subnet dropdown shows:

```

No subnets available for this VCN in the selected compartment and availability domain

```

### Resolution

On the Create Instance networking section, select **"Create new public subnet"** instead of "Select existing subnet". Fill in:

- Subnet name: `public-subnet`
- IPv4 CIDR block: `10.0.0.0/24`

Alternatively, go to **Networking → Virtual Cloud Networks → valuetrack-vcn → Subnets → Create Subnet** and fill in the same values, then return to instance creation.

---

## Oracle Cloud: VCN IPv4 CIDR Block Input

### Problem

The IPv4 CIDR Blocks field shows "No matches found" — it looks like a dropdown but is actually a text input.

### Resolution

Click the field, **type** `10.0.0.0/16`, then press **Enter**. The value will be accepted.

---

## Oracle Cloud: Boot Volume Size

### Decision

The deployment plan originally specified 150 GB. The actual minimum accepted by Oracle is 50 GB (default is 46.6 GB, minimum custom size is 50 GB).

**50 GB is sufficient for a FYP deployment:**

| Item                                    | Estimated size             |
| --------------------------------------- | -------------------------- |
| Ubuntu OS                               | ~5 GB                      |
| Docker images (api + worker + forecast) | ~4 GB                      |
| PostgreSQL data                         | grows with scraping volume |
| Redis data                              | < 1 GB                     |
| Nightly pg_dump backups (7 days)        | small for FYP scale        |

Boot volume can be extended later in the Oracle console without recreating the VM. Start with 50 GB and expand if needed.

---

## VM Shape Reference

| VM                   | Shape               | OCPUs      | RAM   | Purpose          |
| -------------------- | ------------------- | ---------- | ----- | ---------------- |
| `valuetrack-prod`    | VM.Standard.A1.Flex | 3 (target) | 18 GB | Production stack |
| `valuetrack-staging` | VM.Standard.A1.Flex | 1          | 6 GB  | Staging stack    |

Always Free ARM pool total: **4 OCPUs, 24 GB RAM** across all instances in the account.

If running prod temporarily on 1 OCPU / 6 GB, do not create the staging VM until the prod resize succeeds — otherwise you will exhaust the free pool (1+1=2 OCPUs, leaving only 2 for the prod resize to 3).
```
