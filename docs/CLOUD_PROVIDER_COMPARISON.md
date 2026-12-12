# ShopKart – Cloud Provider Comparison (2026)

This guide compares practical hosting combinations for **ShopKart** (`React 19 Vite SPA` + `Java 21 Spring Boot Docker API` + `MySQL 8.0 InnoDB`). Prices below reflect official 2026 published plan structures and constraints; confirm provider billing pages at the moment you create accounts.

---

## 1. Frontend Hosting (React 19 / Vite Static SPA)

| Option | Pricing | Commercial Policy | Key Specs & Limits | Verdict |
| --- | --- | --- | --- | --- |
| **Vercel Hobby** | `$0 / month` | **Strictly non-commercial** (portfolio / learning only) | 100 GB bandwidth/mo, 1M CDN requests/mo, 1 concurrent build, free HTTPS & custom domains, native [vercel.json](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vercel.json) | Ideal for **Learning / Portfolio Demo** |
| **Vercel Pro** | `$20 / month` base seat | **Commercial use allowed** (includes `$20` monthly usage credit) | 1 TB bandwidth included, up to 500 concurrent builds, custom domains, HTTPS, instant rollbacks | **Recommended for Live Storefront** |
| **Render Static Site** | `$0` (Free static tier) | Check Render ToS | Global CDN, automatic HTTPS, custom rewrite rules (`/* -> /index.html`) | Alternative if keeping frontend & backend under one Render workspace |

---

## 2. Backend Hosting (Java 21 Spring Boot `backend/Dockerfile`)

> **JVM Memory Reality**: Spring Boot 3.4 + Hibernate + Jackson typically uses ~300–450 MB RAM idle and spikes higher under traffic. Always size memory conservatively.

| Option | Tier & Pricing | Cold Start / Sleep | Key Specs & Limits | Verdict |
| --- | --- | --- | --- | --- |
| **Render Free** | `$0 / month` | **Sleeps after 15 min idle** (~60s JVM cold start!) | 512 MB RAM, ~0.1 CPU, 750 workspace hours/mo, **outbound SMTP ports `25/465/587` blocked**, automatic HTTPS & 2 custom domains (Hobby workspace) | Acceptable **only** for demoing; bad for checkout & blocked SMTP |
| **Render Starter** | `$7 / month` | **Always-On (no sleep)** | 512 MB RAM, 0.5 CPU, Docker support, `/api/health` zero-downtime checks | **Good minimum staging / low-traffic store** (watch JVM `-Xmx` <= 350m) |
| **Render Standard** | `$25 / month` | **Always-On (no sleep)** | **2 GB RAM, 1 CPU**, comfortable JVM headroom | **Recommended for growing production traffic** |
| **Railway** | `$5 / mo` Hobby floor (plus metered usage) or `$20 / mo` Pro | Continuously running by default | Usage billed at ~$20/vCPU/mo + ~$10/GB RAM/mo; 1 vCPU + 1 GB RAM JVM container runs ~**$25–$30 / mo** net | Good flexible alternative with private service networking; less predictable bill than Render |

---

## 3. Database Hosting (Managed MySQL 8.0 InnoDB)

ShopKart requires **MySQL 8** with `InnoDB` `PESSIMISTIC_WRITE` row locking and Hibernate `ddl-auto=validate`.

| Option | Pricing | Automated Backups & HA | Key Notes | Verdict |
| --- | --- | --- | --- | --- |
| **Railway MySQL** | `$5 / mo` Hobby floor (metered CPU/RAM + `$0.15/GB/mo` storage; ~1 GB RAM costs ~$10+/mo) | Basic persistence volumes; manual/scheduled `mysqldump` needed for PITR | Fast Docker-native MySQL 8 setup alongside backend | Good for **Learning / Staging** |
| **DigitalOcean Managed MySQL** | Flat **~$15.15 / mo** (1 GiB RAM / 1 vCPU) or **~$30 / mo** HA | Built-in automated daily backups, **point-in-time recovery (PITR)**, TLS, automatic failover on HA | Clean predictable flat-rate billing, true MySQL 8 | **Recommended for Small Initial Production** |
| **AWS RDS for MySQL** | New-account onboarding credits (`$100–$200`); `db.t3.micro` ~`$0.017/hr` (`~$12–$13/mo`) + `gp3` storage `$0.115/GB/mo` | Full Enterprise backups, Multi-AZ failover (doubles instance+storage), VPC security groups | Extra charges for Multi-AZ, public IPv4, snapshot space, cross-AZ transfer | **Recommended for Growing / Enterprise E-Commerce** |
| **Aiven / PlanetScale** | Aiven free MySQL retired (`~$110/mo` Dev); PlanetScale starts at `$5/mo` Vitess | Enterprise managed | PlanetScale runs Vitess (not vanilla MySQL 8); Aiven no longer free | Not ideal for low-cost initial MySQL 8 launch |

---

## 4. Recommended Combinations by Stage

1. **Learning & Portfolio Demo (`$0–$5/mo`)**:
   - Frontend: **Vercel Hobby (`$0`, non-commercial)**
   - Backend: **Render Free (`$0`, expect ~60s wake delay + no SMTP)**
   - Database: **Railway MySQL (`$5/mo` Hobby)** *(Note: AWS new-account credits also cover micro RDS temporarily.)*
2. **Small Initial Production Store (~`$42–$45/mo`)**:
   - Frontend: **Vercel Pro (`$20/mo`, commercial-compliant)**
   - Backend: **Render Starter (`$7/mo`, always-on)** *(set `JAVA_TOOL_OPTIONS=-Xmx320m` if using 512 MB)* or **Render Standard (`$25/mo`, 2 GB RAM recommended if budget allows)**
   - Database: **DigitalOcean Managed MySQL (`~$15.15/mo`, daily backups + PITR + TLS)**
3. **Growing E-Commerce Traffic (~`$75+/mo`)**:
   - Frontend: **Vercel Pro (`$20/mo` + custom domain)**
   - Backend: **Render Standard (`$25/mo`, 2 GB RAM / 1 CPU)** or scaled ECS/containers
   - Database: **DigitalOcean HA MySQL (`$30/mo`)** or **AWS RDS Multi-AZ MySQL**
