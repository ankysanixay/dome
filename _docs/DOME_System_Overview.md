# DOME — System Overview

**DOME:** Database Operations Management Engine
**Purpose:** One platform for the DBA team to inventory, monitor, back up, patch and audit every database platform, and the team's daily home page.
**First platform:** SQL Server (2008 R2 through 2025), then Oracle, PostgreSQL, Db2 and Snowflake.

---

## 1. Goals

- Single source of truth for the database estate, replacing the inventory spreadsheet
- Central monitoring and metric history across every platform
- Automated backups and patching, scheduled by Control-M through the API
- License audit readiness: versions, editions and core counts for any point in time
- Machine learning for anomaly detection, forecasting and incident prediction
- A team home page: announcements, on-call, calendars, contacts

---

## 2. Architecture

```
            Browser (DBAs)              Control-M / automation
                  │                              │
                  └──────────────┬───────────────┘
                                 ▼
                     dome-portal  (Nginx + React)
                       /      → React app
                       /api/  → dome-engine
                                 ▼
                     dome-engine  (Flask API, control plane)
                                 ▼
                        dome-data  (PostgreSQL 18)
                         ▲          ▲            ▲
          ┌──────────────┘          │            └──────────────┐
   dome-collector-*          dome-analytics            dome-runner
   (own timers)              (ML, reports)             (backups, patching,
                                                         alerts, purges)
```

**Data and work flow**

| Flow | Path |
|---|---|
| Scheduled collection | Collector timer → source DMVs/APIs → Postgres |
| On-demand work | Portal or Control-M → engine → `confg.task_queue` → collector, runner or analytics → Postgres |
| Viewing data | Portal → engine → Postgres |

- Collectors run independently, so collection continues during engine deploys.
- The task queue uses Postgres (`SELECT … FOR UPDATE SKIP LOCKED` and `LISTEN/NOTIFY`); there is no Redis.
- Collectors write heartbeats, exposed through the engine for Control-M health checks.

---

## 3. Containers

| Container | Role | Phase |
|---|---|---|
| `dome-portal` | Nginx: serves React, routes `/api/` to the engine | Start |
| `dome-engine` | Flask + Gunicorn: REST API and control plane | Start |
| `dome-data` | PostgreSQL 18 | Start |
| `dome-runner` | Backups, patching, alerts, rollups, purges | Start |
| `dome-analytics` | ML training and scoring; reports later | Later |
| `dome-collector-invnt` | Inventory: AWS and OS discovery, EC2 usage, reconciliation | Start |
| `dome-collector-hosts` | Windows and Linux OS metrics | Start |
| `dome-collector-mssql` | SQL Server metrics and inventory facts | Start |
| `dome-collector-oradb` | Oracle | Later |
| `dome-collector-ibmdb` | Db2 | Later |
| `dome-collector-pgsql` | PostgreSQL | Later |
| `dome-collector-snowf` | Snowflake | Later |
| `dome-collector-awscw` | AWS CloudWatch (RDS, Aurora, Redshift, DocumentDB, ElastiCache) | Later |

Only `dome-portal` exposes a port. Everything else stays on the internal Docker network.

---

## 4. Repository Layout

Single GitLab repo:

```
dome/
├── docker-compose.yml
├── .env
├── .gitignore
├── Jenkinsfile
├── README.md
├── portal/        # dome-portal
├── engine/        # dome-engine
├── db/            # dome-data
├── _common/       # shared Python (db access, models, task queue, logging, secrets)
├── collectors/
│   ├── invnt/
│   ├── hosts/
│   └── mssql/     # others added per platform
├── analytics/
├── runner/
├── scripts/       # built-in SQL and PowerShell scripts, seeded into Postgres
├── _certs/        # corporate CA certificates for image builds
└── _docs/
```

### portal/
React + TypeScript (Vite), Tailwind v4, shadcn with Base UI and the Nova preset, and ReUI components. Two-stage Docker build: Node builds, Nginx serves. Nginx falls back to `index.html` for React routes and uses Docker's resolver so it starts even before the engine is up.

### engine/
Flask with Gunicorn, layered as routes → controllers → services → repositories:

```
engine/
├── Dockerfile
├── requirements.txt
├── gunicorn.conf.py
├── wsgi.py
└── app/
    ├── __init__.py       # create_app(), registers routes under /api
    ├── config.py
    ├── routes/
    ├── controllers/
    ├── services/
    ├── repositories/
    ├── schemas/
    ├── auth/
    ├── middleware/
    └── utils/
```

Dependencies only point downward; nothing below the controllers touches Flask, so services can be reused by other containers. API URLs use `/api/...` with no version prefix.

### db/
```
db/
├── Dockerfile          # postgres:18 + pg_isready health check
├── alembic.ini
└── migrations/         # all schema changes
```

### collectors/
One subfolder per collector, each with its own Dockerfile, requirements, entrypoint and queries. Shared code comes from `_common/`.

Collectors and `dome-runner` share one loop, `_common.worker.run()`: do the work, check that Postgres is reachable, wait `HEARTBEAT_SECONDS` (30 by default), repeat. After each successful pass the worker touches `/dev/shm/dome-heartbeat`. Docker's health check (`python -m _common.healthcheck`) marks the container unhealthy after three missed heartbeats, including while Postgres is down.

---

## 5. Data Model

### Schemas

| Schema | Holds |
|---|---|
| `confg` | Settings, collection config, task queue, heartbeats, query catalog |
| `invnt` | Platforms, clusters, nodes, instances, databases, HA groups, applications, contacts, licensing; AWS accounts, EC2 instances, types, volumes and prices |
| `metrc` | Generic metric definitions and samples |
| `event` | Events, maintenance windows, change log |
| `anlyt` | Incident labels, models, predictions, alerts |
| `hosts` | Windows and Linux OS metrics, builds and patches |
| `mssql` | SQL Server metrics, builds, jobs, backups, settings, daily instance and database facts, license snapshots |
| `awscw` | EC2 usage from CloudWatch now; RDS, Aurora and the other AWS services later |
| `oradb`, `ibmdb`, `pgsql`, `mysql`, `snowf`, `rdshf`, `docdb`, `ecach` | Other platforms, added as onboarded |

### Conventions
- `int` identity keys for inventory, `bigint` for events
- Time-series tables use the `_sample` suffix, with natural keys, monthly partitions and stored deltas for cumulative counters
- Raw samples kept 30–60 days, with hourly and daily rollups kept longer
- Discovered data is never hand-edited; business data and license entitlements are entered in the portal
- Inventory rows are marked inactive, never deleted

### Inventory topology (all platforms)
`platform` → `cluster` → `node` → `instance` → `database`, with `instance_database` for Oracle RAC, `parent_database_id` for Oracle PDBs, and `ha_group` / `ha_member` / `ha_database` covering AGs, Data Guard, Db2 HADR, Postgres replication and AWS replicas. A `node` on EC2 links to its `ec2_instance`, and its drives to their EBS volumes.

---

## 6. Collection

### Intervals

| Interval | What |
|---|---|
| 1 minute | Waits, CPU, PLE, memory grants, blocking, AG send and redo queues |
| 5 minutes | Database and log space, tempdb, file IO latency, volume free space |
| 15 minutes | Query Store summary (top N) |
| Hourly | Config, builds and patch levels |
| Every few hours | OS inventory (Control-M) |
| Daily | AWS inventory and EC2 usage; database facts, during working hours (Control-M) |
| Each cycle | New job runs, backups, error log entries, deadlocks, cluster events |

### Version support
Queries live in a `confg` query catalog with `min_version` and `max_version`. The collector picks the variant matching each instance's major version, from 2008 R2 (10.50) to 2025 (17). Unsupported items are skipped, not errored.

### Coexisting with SolarWinds DPA
- Read-only collection; never clear wait stats or touch DPA's sessions or Query Store settings
- Dedicated login with `Application Name=DOME-Collector`
- DPA keeps detailed query-level wait analysis; DOME covers AG health, backups, jobs, space, builds, licensing and ML

---

## 7. Inventory and License Audit

- **Business data:** application, owners, environment, criticality, cost center, compliance scope (spreadsheet import, then portal)
- **Discovered data:** collected in three layers, because each can only be seen from its own side, then joined:

  | Layer | Source | Gives |
  |---|---|---|
  | AWS | EC2, EBS, CloudWatch and Pricing APIs | instance type and limits, licences AWS bills for, volumes, use, list prices |
  | OS | the host, through SSM Run Command, WinRM or SSH | hostname, IPs, OS build and patches, CPUs, memory, drives, cluster, database services |
  | Database, one per platform | the engine, with a read-only login | edition, version, settings, databases, HA, features in use |

  The AWS and SQL Server layers start from existing scripts (`ec2_inventory.ps1` and `sql_server_facts.sql`); the OS script is new. On-prem servers start at the OS layer.
- **Entitlements:** license pools, Software Assurance, BYOL vs license-included (licensing team)
- **Reconciliation:** matches the layers (EC2 instance ID reported by the host, EBS volume ID from the drive, instances from the host's services), then raises issues for missing layers, CPU or memory that disagree, the edition AWS bills vs the one installed, idle licensed CPUs, missing owners, and unlicensed or out-of-support instances
- **Daily license snapshots:** edition, version, cores visible and in use, VM type, HA role and Enterprise feature usage, built from each day's database facts, so any past audit date can be reproduced
- **Sizing:** EC2 type limits and use, next to what the database reports, with list-price costs as is, on Linux and with own SQL licences; costs are worked out in views, never stored
- **Reports:** license position, downgrade candidates, lifecycle, patch compliance, ownership gaps, change history

Full detail: [DOME_Inventory_Technical_Build.md](DOME_Inventory_Technical_Build.md).

---

## 8. Analytics and ML

| Use | Approach |
|---|---|
| Capacity forecasting | Prophet, ARIMA/ETS or linear growth on disk, log and tempdb |
| Anomaly detection | Seasonal baselines, Isolation Forest, STL residuals |
| Incident prediction | LightGBM/XGBoost on lagged metrics, labeled with past incidents |
| Job runtime and failure | Regression and classification on job history |
| Query regressions | Change-point detection on Query Store data |
| Alert noise reduction | Clustering alerts that fire together |

- Models are per instance or per AG, keyed so history survives failovers
- Features include current role, minutes since failover, maintenance windows, recent changes and SQL major version
- Scoring every collection interval; anomaly and forecast models retrain nightly, classifiers weekly, and after major changes such as patching

---

## 9. Portal

**Navigation:** Team | SQL Server | Oracle | PostgreSQL | Db2 | Snowflake | Admin

- **Team:** dashboard, announcements, contacts, on-call, PTO calendar, and a change calendar for after-hours changes, linked to ServiceNow by CHG number
- **Each platform:** Dashboard, Inventory, Backups, Jobs, Licensing (platforms not yet onboarded show a placeholder). Storage, HA/DR, security and jobs have no pages of their own: every issue belongs to a server, so the dashboard's Action Required table lists only the servers with a problem, its tiles filter it by area, and each cell opens the matching tab on the server or instance page. Inventory lists every server by what it is (version, edition, application, owner, environment), not its health, auto-sized to fit without scrolling sideways; sizing is on each server's Sizing tab
- **Drill-down pages, not dialogs:** Inventory lists servers; each server, SQL instance, availability group and database has its own linkable page (`/inventory/servers/…`, `/instances/…`, `/ags/…`, `/databases/…`) with tabs kept in the URL. A server can run several instances, and an instance can be in several availability groups and log shipping pairs. Dialogs are only for forms
- **Admin:** API keys, audit log, roles, settings and thresholds
- **Script catalog:** Monaco editor for SQL and PowerShell, with versions and approvals stored in Postgres
- **Theme:** light, dark and system modes

---

## 10. Security

- **People:** automatic Entra SSO with no login page; roles Viewer, Operator, Admin and Approver mapped from AD groups
- **Automation:** Control-M uses the API only, with prefixed, hashed, scoped and expiring API keys
- **Credentials:** AWS Secrets Manager or the company vault, never in config files or Postgres
- **SQL logins:** separate least-privilege collector and runner accounts
- **Auditing:** append-only log of sign-ins, edits, tasks and API calls
- **Web:** deny by default, CSRF protection, security headers

---

## 11. Deployment

**Dev pipeline**
1. Push to GitLab
2. Webhook triggers Jenkins
3. Jenkins sends an SSM command to the dev EC2 host
4. Host pulls the commit with a read-only deploy token
5. Host runs `docker compose up -d --build`
6. Jenkins checks `/api/health`

**Hosting**
- Dev: one EC2 host with Docker Compose
- Production (later): two app hosts across AZs, Postgres possibly on RDS, images from a registry

**Build notes**
- The corporate proxy certificate must be copied into the portal and Python images for `npm` and `pip`
- Postgres 18 volumes mount at `/var/lib/postgresql`
- TypeScript 7 no longer accepts `baseUrl`; use `paths` only

---

## 12. Integrations

| System | Role |
|---|---|
| GitLab | Source control |
| Jenkins | Build and deploy |
| Control-M | Scheduled backups, discovery, training and purges through the API |
| Splunk | Container and audit logs |
| SolarWinds DPA | Query-level wait analysis (DOME avoids overlap) |
| AWS | EC2/RDS discovery, CloudWatch metrics, list prices (Pricing API), Secrets Manager, SSM (deploys and OS inventory) |
| Entra ID | Single sign-on and role groups |

---

## 13. Planned Modules

- **Windows vs Linux readiness:** per-instance feature assessment to decide which SQL Server workloads can move to Ubuntu on EC2 and which stay on Windows Server 2025, from the daily database facts (Windows logins, linked server drivers, jobs, mirroring, merge replication, FCIs)
- **Automated patching:** using build history and the build reference table
- **Capacity and cost reports:** in `dome-analytics`

---

## 14. Build Order

1. Repo, Compose, and bare containers: `db`, `engine` (health check), `portal` (app shell and theme)
2. Security: Entra SSO, roles, API keys, audit log
3. Team page basics
4. SQL Server inventory: business tables, spreadsheet import, then AWS, SQL Server facts and OS discovery, then reconciliation
5. SQL Server metrics collection and dashboard
6. Backups, jobs and storage pages; backups through Control-M
7. Script catalog
8. License snapshots and audit reports
9. Analytics and ML once a few weeks of metrics exist
10. Other platforms, one tab at a time

---

## 15. Related Documents

- [DOME_Inventory_Technical_Build.md](DOME_Inventory_Technical_Build.md)
- `DOME_Infrastructure_Technical_Build.md`
