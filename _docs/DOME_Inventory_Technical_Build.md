# DOME — Inventory Technical Build

How DOME builds its inventory: what it collects, from where, where each fact is
stored, and how the pieces are joined into one picture of each server.

Part of [DOME — System Overview](DOME_System_Overview.md), section 7.

---

## 1. The idea

Every database server has three layers, and each one can only be seen from its
own side:

```
  AWS          the EC2 instance: type, billed licences, volumes, price, use
   │
  OS           the host: name, IPs, OS build, drives, memory, cluster, services
   │
  Database     the instance: edition, version, settings, databases, HA, features
```

So inventory is three collections, not one, plus a fourth step that joins them:

| Step | Answers | Source |
|---|---|---|
| **1. AWS inventory** | What are we paying for? | EC2, EBS, CloudWatch and Pricing APIs |
| **2. OS inventory** | What is the machine? | The host itself, through SSM, WinRM or SSH |
| **3. Database inventory**, one per platform | What is running on it? | The database engine, with a read-only login |
| **4. Reconciliation** | Do the three agree, and is anything missing? | DOME's own tables |

No layer can stand in for another:

- AWS has no drive letters, no memory in use and no idea what's installed. Its
  `Platform` is what AWS **bills**, not what runs.
- The OS can't see billing, licences included in the price or the instance
  type's limits.
- The database can't see the hardware it's on beyond what the OS gives it, or
  what any of it costs.
- Not every server is on EC2. On-prem servers, and other clouds later, skip
  step 1 and start at the OS.

Most of the questions DOME exists to answer need all three side by side:

| Question | AWS | OS | Database |
|---|---|---|---|
| Is this server the right size? | type limits, CPU, disk and network use | memory, drives | memory SQL Server wants and uses, workload |
| Are we licensed correctly? | licence AWS bills for, vCPUs | cores and sockets visible | edition installed, cores in use, Enterprise features |
| Could it move to Standard, or to Linux? | cost of each option | OS version | features, Windows logins, linked server drivers, jobs |
| Which servers could be merged? | cost | | collation, workload, sizes, HA partners |
| What breaks if this server goes? | | cluster membership | AGs, log shipping, replication, linked servers |

---

## 2. Starting points

Two of the three collections already exist as standalone scripts in the Arsenal
repository. They were written for one-off sizing and licensing reviews and
write CSVs. DOME turns them into scheduled collections that write to Postgres
and keep history.

| Layer | Existing script | What it does today |
|---|---|---|
| AWS | `Arsenal/docs/aws/ec2-inventory.md` (`ec2_inventory.ps1`) | PowerShell and the AWS CLI. One account and region per run. One CSV row per instance: instance and licences, type specs, volumes, 90 days of CPU, disk and network percentiles, and list-price cost estimates (now, on Linux, with own SQL licence, storage). |
| OS | none yet | Needs writing; see [section 4](#4-os-inventory) |
| SQL Server | `Arsenal/docs/sqlserver/sql-server-facts.md` (`sql_server_facts.sql`) | T-SQL, read-only, 2008 R2 to 2025. Two results: one row for the instance (edition, version, CPU, memory, storage, settings, warnings, security, features, HA) and one row per user database. Every row has `collected_at_utc`. |

The scripts' column documentation is the reference for what each fact means
and how to read it. This document covers how DOME collects and stores them.

### What changes when they move into DOME

| In the scripts | In DOME |
|---|---|
| CSV per run, kept on someone's laptop | Rows in Postgres, every run kept |
| AWS CLI profile name as the account | The 12-digit account ID, with a display name in `invnt.aws_account` |
| One account and region per run | Every account and region in `confg`, through an assumed read-only role |
| Volumes summed per instance | One row per volume |
| Percent-of-limit and cost columns written out | Worked out in views from the stored facts and prices, so a price change updates every estimate |
| Run by hand in SSMS or PowerShell | Scheduled by Control-M through the API, or on demand from the portal |
| Lists such as `edition_features` as text | Kept as text first; split into rows when a page needs to filter on them |

---

## 3. AWS inventory

**Runs in:** `dome-collector-invnt`, in Python with boto3, porting the logic of
`ec2_inventory.ps1`.
**Permissions:** the script's read-only set (`ec2:Describe*`,
`cloudwatch:GetMetricStatistics`, `cloudwatch:GetMetricData`,
`cloudwatch:ListMetrics`, `pricing:GetProducts`), granted by a role in each
account that DOME assumes.

| Table | One row per | Holds | Changes |
|---|---|---|---|
| `invnt.aws_account` | account | account ID, display name, regions to scan | by hand |
| `invnt.ec2_instance` | instance | instance ID, account, region, `Name` tag and other tags, state, type, platform, billing code (`Operation`), tenancy, lifecycle, launch time, AMI, vCPUs, cores, threads per core, CloudWatch agent present, private IPs, `node_id` | when someone changes the server |
| `invnt.ec2_type` | instance type | default vCPUs, CPU maker, GHz, architecture, burstable, memory, EBS baseline IOPS and MB/s, network bandwidth and baseline | almost never |
| `invnt.ec2_volume` | EBS volume | volume ID, instance, device, type, size, IOPS, throughput, encrypted | occasionally |
| `invnt.ec2_price` | region, type, billing code, tenancy | On-Demand monthly list price; EBS rates by volume type | a few times a year |
| `awscw.ec2_usage` | instance per run | period, days with data, CPU average, p50, p95, p99 and max; disk IOPS and MB/s p95; network Mbps p95 | every run |

**Views**

- `invnt.ec2_sizing`: each instance with its type's limits, latest usage, the
  percent-of-limit figures (`DiskIopsPctOfLimit`, `DiskMBpsPctOfLimit`,
  `NetPctOfBaseline`) and the four cost estimates from the script. The
  Inventory page's Sizing column and the Licensing page read this.

**Usage history.** The first version stores the script's 90-day summary once a
day, which already gives a trend. If peaks need more detail, a later version
pulls hourly CloudWatch readings into `awscw.ec2_sample` and works the
percentiles out in DOME, following the `_sample` conventions.

---

## 4. OS inventory

**Runs in:** `dome-collector-invnt`. On EC2 the script is sent with SSM Run
Command (`AWS-RunPowerShellScript` or `AWS-RunShellScript`), which needs no
stored Windows or SSH credentials and is already how deployments reach hosts.
On-prem servers use WinRM or SSH with credentials from the vault.
**Script:** to be written: one PowerShell script for Windows and one shell
script for Linux, both returning JSON.

| Area | Facts | Why |
|---|---|---|
| Identity | hostname, FQDN, domain, IP addresses, **EC2 instance ID** (from instance metadata) | The instance ID makes the AWS ↔ OS match exact instead of guessed from names |
| OS | name, version, build, edition, install date, last boot, last patch installed | Patch compliance, end-of-support dates, uptime |
| CPU and memory | sockets, cores, logical CPUs, total memory, page file | Must agree with AWS and with what SQL Server reports |
| Drives | letter or mount point, size, free, file system, allocation unit size, **EBS volume ID** (from the NVMe serial number) | Joins each drive to its `invnt.ec2_volume`. SQL Server data drives should use 64 KB allocation units. |
| Cluster | Windows failover cluster or Pacemaker name and nodes | FCIs and AG clusters span several hosts |
| Database services | SQL Server, Oracle, Postgres and Db2 services or processes: instance name, port, service account, state | **Tells step 3 which instances to connect to**, and finds ones nobody listed |
| Settings | power plan, time zone | Small settings that commonly drift |

| Table | One row per | Holds |
|---|---|---|
| `invnt.node` | host | identity, OS, CPU, memory, last boot, `cluster_id`, `ec2_instance_id` |
| `invnt.cluster` | cluster | name, type (WSFC, Pacemaker), nodes through `invnt.node` |
| `invnt.node_disk` | drive or mount | size, file system, allocation unit, `ec2_volume_id` |
| `invnt.node_service` | database service | platform, instance name, port, account, state; becomes an `invnt.instance` when step 3 connects |

Free space and memory in use change by the minute; they belong to
`dome-collector-hosts` and the `hosts` schema, not to inventory. Inventory keeps
only sizes and settings.

---

## 5. Database inventory

One collection per platform, run by that platform's collector, because each
engine needs its own driver and queries. SQL Server comes first.

**Runs in:** `dome-collector-mssql`.
**Script:** `sql_server_facts.sql`, stored in the `confg` query catalog. It
already handles 2008 R2 to 2025 by itself and skips checks a version lacks,
noting them in `check_notes`.
**Login:** the collector's least-privilege login: `VIEW SERVER STATE`,
`VIEW ANY DEFINITION`, `SELECT` on `msdb` and `VIEW DATABASE STATE` in each
database. Databases it can't open are listed in `databases_not_checked`, not
skipped silently.

The script's two results split by how often each fact changes:

**Result 1, the instance**

| Table | Holds | From the script's groups |
|---|---|---|
| `invnt.instance` | what the instance **is**: edition, release, version, product level, CU, host OS, virtual machine, collation, clustered, HADR enabled, start time | Edition and version; HA |
| `mssql.instance_config` | how it's **set**: MAXDOP, cost threshold, min and max memory, optimize for ad hoc, memory model, instant file initialization, default paths, TempDB files and sizes, authentication mode, trace flags | CPU, Memory, Storage, Security |
| `mssql.instance_fact` | one row per run of everything **counted or measured**: CPUs and schedulers online and offline, memory target and total, PLE and grants pending, batch requests, database counts and sizes, growth per month, database warnings, logins, linked servers and providers, Agent jobs, edition features, HA counts, completeness | the rest |

**Result 2, each database**

| Table | Holds |
|---|---|
| `invnt.database` | what the database **is**: name, state, created, owner, recovery model, compatibility level, collation, file and filegroup counts, TDE, page verify, auto-shrink and auto-close, snapshot settings, Query Store, CDC, Service Broker, trustworthy |
| `mssql.database_fact` | one row per run: data and log sizes, last full, differential and log backups, full backup size, growth per month, last read and write, edition features, HA roles, `note` |

**HA topology.** The facts script counts AGs, replicas, mirroring, log shipping
and replication, and lists each database's roles, which is enough for sizing.
The full topology in `invnt.ha_group`, `invnt.ha_member` and
`invnt.ha_database` (which replicas, which databases, which partner) needs its
own discovery queries in the same collector.

**One owner per fact.** Some facts here are also collected every few minutes by
the SQL Server metrics collector, such as backups and database space. The
metrics collector owns those for monitoring and alerting; the facts copy is a
daily snapshot for sizing, licensing and migration planning, and is never used
for alerts.

**Daily license snapshot.** `mssql.license_snapshot`, described in the overview,
is a view of the day's `instance_fact` and `invnt.instance` rows: edition,
version, CPUs visible and in use, virtual machine, HA role and Enterprise
features. Keeping every daily `instance_fact` row is what makes any past audit
date reproducible.

**Other platforms** follow the same split, each with its own facts script:
identity into `invnt.instance` and `invnt.database`, settings and per-run facts
into the platform's own schema (`oradb`, `pgsql`, `ibmdb`, `snowf`).

---

## 6. Reconciliation

Runs in `dome-collector-invnt` after each discovery pass. It joins the layers,
then raises an issue for anything that doesn't fit.

### Matching

| Join | Key | Fallback |
|---|---|---|
| EC2 instance ↔ host | instance ID reported by the OS | private IP, then hostname against the `Name` tag |
| EBS volume ↔ drive | volume ID from the NVMe serial | device name |
| Host ↔ database instance | the host's service list, then the instance's physical host name | hostname |
| FCI ↔ hosts | cluster name and node list | |

A match found by a fallback is kept but flagged, so someone can confirm it.

### Checks

| Check | Compares | Raised when |
|---|---|---|
| Missing layer | all three | an EC2 instance with no host, a host with no EC2 instance (and not on-prem), a database service DOME can't connect to, an instance on an unknown host |
| CPU agrees | `ec2_instance.vcpu`, `node` logical CPUs, `instance_fact` logical CPUs | they differ |
| Memory agrees | `ec2_type` memory, `node` memory, `instance_fact` server memory | they differ by more than rounding |
| Licence billed vs installed | `ec2_instance.platform` and `operation`, `invnt.instance.edition` | AWS bills an edition other than the one installed, or bills SQL Server where it's licensed outside AWS |
| Paying for idle CPUs | `instance_fact` schedulers offline | above 0 |
| Standard limits | edition, CPUs, memory | Standard on more cores or memory than it can use |
| Non-production edition in production | edition, business environment | Developer or Evaluation in Prod |
| Ownership | business data | no application or owner |
| Out of support | release, product level, OS version | past end of support |

Issues are kept until they clear, with when they were first and last seen, the
same as the dashboard's health problems.

---

## 7. Schedule and history

| What | How often | Started by |
|---|---|---|
| AWS inventory and EC2 usage | daily, after midnight UTC | Control-M through the API |
| OS inventory | every few hours | Control-M |
| Database facts | daily, during working hours, so in-memory figures reflect normal load | Control-M |
| Reconciliation | after each discovery pass | the collector |
| Any of the above for one server | on demand | **Refresh** on the server page |

- **Identity tables** (`invnt.*`) hold the current state. Changes are written to
  `event.change_log` with old and new values, so an edition change or a resize
  shows on the server's history tab.
- **Fact tables** (`awscw.ec2_usage`, `mssql.instance_fact`,
  `mssql.database_fact`) keep a row per run, for trends and audits.
- **Nothing is deleted.** A server that disappears is marked inactive with the
  date it was last seen.
- **Discovered data is never edited in the portal.** Business data
  (application, owners, environment, criticality) is, and it lives in separate
  columns and tables so discovery never overwrites it.

---

## 8. Build order

1. `invnt.aws_account`, the EC2 tables and the AWS collection; import a past
   `ec2_inventory.ps1` CSV to have data on day one
2. SQL Server facts: catalog entry, the collector running it, `invnt.instance`,
   `invnt.database` and the fact tables; import past CSVs from SSMS runs
3. OS script for Windows through SSM, then `invnt.node` and `invnt.node_disk`
4. Reconciliation: matching first, then the checks one at a time
5. Views: `invnt.ec2_sizing`, `mssql.license_snapshot`, then the portal's
   Inventory Health and Sizing columns from real data
6. Linux OS script, on-prem hosts over WinRM and SSH, then other platforms

---

## 9. Open questions

- **AWS access:** one role per account assumed from the DOME host, or an
  organization-wide role? Which accounts and regions are in scope?
- **SSM coverage:** are all database hosts running the SSM agent with an
  instance profile that allows Run Command?
- **Untagged instances:** the script skips instances without a `Name` tag.
  Should DOME list them as reconciliation issues instead?
- **Memory use:** most instances don't run the CloudWatch agent. Is DPA, or the
  `hosts` collector, the source for memory in use?
- **Actual cost:** list prices leave out Reserved Instances, Savings Plans and
  discounts. Should DOME also read Cost Explorer for what each server really
  cost?
