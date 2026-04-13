# Deployment Troubleshooting & Configuration Notes

Real-world issues encountered during deployment and their resolutions.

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

**Step 4 — Keep retrying:**

- Capacity frees up unpredictably as other users terminate instances
- Best times to retry: **2–4 AM Malaysia time** (MYT, UTC+8) when usage is lowest
- Keep the Create Instance form open in the browser — just click Create every 5–10 minutes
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

| Item | Estimated size |
|---|---|
| Ubuntu OS | ~5 GB |
| Docker images (api + worker + forecast) | ~4 GB |
| PostgreSQL data | grows with scraping volume |
| Redis data | < 1 GB |
| Nightly pg_dump backups (7 days) | small for FYP scale |

Boot volume can be extended later in the Oracle console without recreating the VM. Start with 50 GB and expand if needed.

---

## VM Shape Reference

| VM | Shape | OCPUs | RAM | Purpose |
|---|---|---|---|---|
| `valuetrack-prod` | VM.Standard.A1.Flex | 3 (target) | 18 GB | Production stack |
| `valuetrack-staging` | VM.Standard.A1.Flex | 1 | 6 GB | Staging stack |

Always Free ARM pool total: **4 OCPUs, 24 GB RAM** across all instances in the account.

If running prod temporarily on 1 OCPU / 6 GB, do not create the staging VM until the prod resize succeeds — otherwise you will exhaust the free pool (1+1=2 OCPUs, leaving only 2 for the prod resize to 3).
