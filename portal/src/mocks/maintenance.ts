// Sample database maintenance jobs. All of it is made up.
import type { Platform } from "@/mocks/platforms"
import {
  buildJobs,
  daily,
  weekly,
  type Job,
  type Problems,
  type Task,
} from "@/mocks/jobs"

const tasks: Record<Platform, Task[]> = {
  "SQL Server": [
    {
      task: "DBCC CHECKDB",
      command: "DBCC CHECKDB WITH NO_INFOMSGS",
      when: weekly("Sat", 22),
      minutes: 95,
      error: "CHECKDB found 2 consistency errors in one database.",
    },
    {
      task: "Re-index",
      command: "ALTER INDEX REBUILD or REORGANIZE, by fragmentation",
      when: weekly("Sun", 1),
      minutes: 70,
      error: "The transaction log filled up during an index rebuild.",
    },
    {
      task: "Update statistics",
      command: "UPDATE STATISTICS on changed tables",
      when: daily(3),
      minutes: 18,
      error: "Timed out waiting for a lock.",
    },
    {
      task: "History cleanup",
      command: "Delete old job and backup history from msdb",
      when: weekly("Sun", 5),
      minutes: 4,
      error: "Timed out waiting for a lock.",
    },
  ],
  Oracle: [
    {
      task: "Gather statistics",
      command: "DBMS_STATS.GATHER_DATABASE_STATS",
      when: daily(2),
      minutes: 35,
      error: "Ran out of temporary space.",
    },
    {
      task: "Index rebuild",
      command: "ALTER INDEX REBUILD",
      when: weekly("Sun", 1),
      minutes: 80,
      error: "Ran out of temporary space.",
    },
    {
      task: "Structure check",
      command: "ANALYZE TABLE VALIDATE STRUCTURE CASCADE",
      when: weekly("Sat", 22),
      minutes: 110,
      error: "A table and its index don't match.",
    },
  ],
  PostgreSQL: [
    {
      task: "VACUUM ANALYZE",
      command: "VACUUM (ANALYZE)",
      when: daily(2),
      minutes: 25,
      error: "Canceled by a lock timeout.",
    },
    {
      task: "Reindex",
      command: "REINDEX DATABASE CONCURRENTLY",
      when: weekly("Sun", 1),
      minutes: 60,
      error: "Canceled by a lock timeout.",
    },
    {
      task: "Integrity check",
      command: "pg_amcheck",
      when: weekly("Sat", 22),
      minutes: 45,
      error: "An index has items out of order.",
    },
  ],
  Db2: [
    {
      task: "RUNSTATS",
      command: "RUNSTATS WITH DISTRIBUTION AND DETAILED INDEXES ALL",
      when: daily(2),
      minutes: 30,
      error: "Timed out waiting for a lock.",
    },
    {
      task: "REORG",
      command: "REORG TABLE and REORG INDEXES, as REORGCHK suggests",
      when: weekly("Sun", 1),
      minutes: 75,
      error: "The table space is full.",
    },
    {
      task: "Integrity check",
      command: "INSPECT CHECK DATABASE",
      when: weekly("Sat", 22),
      minutes: 50,
      error: "INSPECT found a damaged page.",
    },
  ],
  Snowflake: [],
}

const problems: Problems = {
  "SQLPRD-021/DBCC CHECKDB": "Failed",
  "SQLUAT-058/Re-index": "Failed",
  "SQLPRD-076/Update statistics": "Failed",
  "SQLDEV-007/Re-index": "Overdue",
  "SQLPRD-037/DBCC CHECKDB": "Overdue",
  "SQLPRD-040/DBCC CHECKDB": "Running",
  "SQLUAT-014/Re-index": "Running",
  "ORAPRD-005/Index rebuild": "Failed",
  "PGPRD-009/VACUUM ANALYZE": "Failed",
  "DB2PRD-004/REORG": "Overdue",
}

const build = (platform: Platform) =>
  buildJobs(platform, tasks[platform], problems)

export const maintenanceJobs: Record<Platform, Job[]> = {
  "SQL Server": build("SQL Server"),
  Oracle: build("Oracle"),
  PostgreSQL: build("PostgreSQL"),
  Db2: build("Db2"),
  Snowflake: build("Snowflake"),
}
