// Sample job library: the scripts DOME runs on servers.
// All of it is made up.
import { subDays } from "date-fns"

import type { Platform } from "@/mocks/platforms"

export const jobCategories = [
  "Backup",
  "Maintenance",
  "Monitoring",
  "Security",
  "General",
] as const

export type JobCategory = (typeof jobCategories)[number]

// Monaco language ids.
export type ScriptLanguage = "sql" | "pgsql" | "shell" | "powershell"

export type ScriptVersion = {
  number: number
  script: string
  savedBy: string
  savedAt: Date
  comment: string
}

export type JobDefinition = {
  id: string
  platform: Platform
  category: JobCategory
  // A server runs one job of each type, such as Full or Log.
  type: string
  name: string
  // Platform versions it can run on; empty means all of them.
  versions: string[]
  language: ScriptLanguage
  // The Control-M job that calls the engine to start it.
  controlM: string
  // How many servers the engine runs at once.
  batchSize: number
  // The default schedule. Backup and Maintenance jobs leave it out and use
  // the one their sample jobs run on.
  schedule?: string
  // DOME fills these in: sqlcmd variables in T-SQL, environment variables in
  // shell scripts.
  parameters: [name: string, value: string][]
  // Newest first.
  history: ScriptVersion[]
}

type Change = {
  by: string
  daysAgo: number
  comment: string
  // Turns this version's script back into the one before it.
  undo?: [newer: string, older: string][]
}

// Builds the saved versions, newest first, from the current script.
function history(current: string, changes: Change[]): ScriptVersion[] {
  let script = current
  return changes.map(({ by, daysAgo, comment, undo = [] }, index) => {
    const version: ScriptVersion = {
      number: changes.length - index,
      script,
      savedBy: by,
      savedAt: subDays(new Date(), daysAgo),
      comment,
    }
    script = undo.reduce(
      (text, [newer, older]) => text.replace(newer, older),
      script
    )
    return version
  })
}

const sqlVersions = {
  s3: ["2022", "2025"],
  disk: ["2008 R2", "2012", "2016", "2017", "2019"],
}

type SqlBackup = "FULL" | "DIFF" | "LOG"

const sqlBackupStatement: Record<SqlBackup, string> = {
  FULL: "BACKUP DATABASE",
  DIFF: "BACKUP DATABASE",
  LOG: "BACKUP LOG",
}

const sqlBackupFilter: Record<SqlBackup, string> = {
  FULL: "",
  // master can only have full backups.
  DIFF: "\n      AND name <> N'master'",
  LOG: "\n      AND recovery_model_desc <> N'SIMPLE'",
}

const sqlBackupOptions = (kind: SqlBackup) =>
  kind === "DIFF"
    ? "DIFFERENTIAL, COMPRESSION, CHECKSUM"
    : "COMPRESSION, CHECKSUM"

// SQL Server 2022 and later write straight to S3.
const sqlS3Backup = (
  kind: SqlBackup
) => `-- ${kind} backup of every online database, written straight to S3.
-- Needs SQL Server 2022 or later and the S3 credential DOME sets up.
SET NOCOUNT ON;

DECLARE @name sysname, @url nvarchar(400), @failed nvarchar(max) = N'';
DECLARE @server sysname = REPLACE(@@SERVERNAME, N'\\', N'$');
DECLARE @stamp char(15) = FORMAT(SYSUTCDATETIME(), 'yyyyMMdd_HHmmss');

DECLARE dbs CURSOR LOCAL FAST_FORWARD FOR
    SELECT name FROM sys.databases
    WHERE state_desc = N'ONLINE'
      AND name <> N'tempdb'${sqlBackupFilter[kind]};

OPEN dbs;
FETCH NEXT FROM dbs INTO @name;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @url = N'$(BackupUrl)/' + @server + N'/' + @name
             + N'/${kind}_' + @stamp + N'.${kind === "LOG" ? "trn" : "bak"}';
    BEGIN TRY
        ${sqlBackupStatement[kind]} @name TO URL = @url
            WITH ${sqlBackupOptions(kind)},
                 MAXTRANSFERSIZE = 20971520;
    END TRY
    BEGIN CATCH
        SET @failed += @name + N': ' + ERROR_MESSAGE() + NCHAR(10);
    END CATCH;
    FETCH NEXT FROM dbs INTO @name;
END;
CLOSE dbs;
DEALLOCATE dbs;

-- Report every database that failed, after trying them all.
IF @failed <> N'' THROW 50000, @failed, 1;
`

// Older versions can't write to S3: they back up to disk, then DOME copies
// the files to S3. It avoids FORMAT and THROW, which 2008 R2 doesn't have.
const sqlDiskBackup = (
  kind: SqlBackup
) => `-- ${kind} backup of every online database to local disk.
-- For SQL Server 2008 R2 to 2019, which can't write to S3. Afterwards DOME
-- copies the new files to $(BackupUrl) and deletes local files older than
-- $(LocalDays) days.
SET NOCOUNT ON;

DECLARE @name sysname, @file nvarchar(400), @failed nvarchar(max);
DECLARE @stamp char(15) = CONVERT(char(8), GETUTCDATE(), 112) + '_'
    + REPLACE(CONVERT(char(8), GETUTCDATE(), 108), ':', '');
SET @failed = N'';

DECLARE dbs CURSOR LOCAL FAST_FORWARD FOR
    SELECT name FROM sys.databases
    WHERE state_desc = N'ONLINE'
      AND name <> N'tempdb'${sqlBackupFilter[kind]};

OPEN dbs;
FETCH NEXT FROM dbs INTO @name;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @file = N'$(BackupDir)\\' + @name + N'\\${kind}_' + @stamp
              + N'.${kind === "LOG" ? "trn" : "bak"}';
    BEGIN TRY
        ${sqlBackupStatement[kind]} @name TO DISK = @file
            WITH ${sqlBackupOptions(kind)};
    END TRY
    BEGIN CATCH
        SET @failed = @failed + @name + N': ' + ERROR_MESSAGE() + NCHAR(10);
    END CATCH;
    FETCH NEXT FROM dbs INTO @name;
END;
CLOSE dbs;
DEALLOCATE dbs;

IF @failed <> N'' RAISERROR(N'%s', 16, 1, @failed);
`

const s3Parameters: JobDefinition["parameters"] = [
  ["BackupUrl", "s3://dome-backups.s3.us-east-1.amazonaws.com/sql"],
]
const diskParameters: JobDefinition["parameters"] = [
  ["BackupUrl", "s3://dome-backups/sql"],
  ["BackupDir", "D:\\Backups"],
  ["LocalDays", "2"],
]

// Loops over every online database except tempdb.
const sqlEachDatabase = (
  body: string
) => `DECLARE @name sysname, @sql nvarchar(max), @failed nvarchar(max);
SET @failed = N'';

DECLARE dbs CURSOR LOCAL FAST_FORWARD FOR
    SELECT name FROM sys.databases
    WHERE state_desc = N'ONLINE' AND name <> N'tempdb';

OPEN dbs;
FETCH NEXT FROM dbs INTO @name;
WHILE @@FETCH_STATUS = 0
BEGIN
    BEGIN TRY
${body}
    END TRY
    BEGIN CATCH
        SET @failed = @failed + @name + N': ' + ERROR_MESSAGE() + NCHAR(10);
    END CATCH;
    FETCH NEXT FROM dbs INTO @name;
END;
CLOSE dbs;
DEALLOCATE dbs;

IF @failed <> N'' RAISERROR(N'%s', 16, 1, @failed);
`

const sqlCheckDb = `-- Checks every database for corruption.
SET NOCOUNT ON;

${sqlEachDatabase(`        DBCC CHECKDB (@name) WITH NO_INFOMSGS, ALL_ERRORMSGS, PHYSICAL_ONLY;`)}`

const sqlReindex = `-- Rebuilds or reorganizes indexes by how fragmented they are.
-- Only indexes with at least $(MinPages) pages are worth the work.
SET NOCOUNT ON;

${sqlEachDatabase(`        SET @sql = N'USE ' + QUOTENAME(@name) + N';
DECLARE @cmd nvarchar(max) = N'''';
SELECT @cmd += N''ALTER INDEX '' + QUOTENAME(i.name)
    + N'' ON '' + QUOTENAME(s.name) + N''.'' + QUOTENAME(o.name)
    + CASE WHEN f.avg_fragmentation_in_percent >= $(RebuildPercent)
           THEN N'' REBUILD WITH (ONLINE = ON, SORT_IN_TEMPDB = ON);''
           ELSE N'' REORGANIZE;'' END + NCHAR(10)
FROM sys.dm_db_index_physical_stats(DB_ID(), NULL, NULL, NULL, ''LIMITED'') f
JOIN sys.indexes i ON i.object_id = f.object_id AND i.index_id = f.index_id
JOIN sys.objects o ON o.object_id = i.object_id
JOIN sys.schemas s ON s.schema_id = o.schema_id
WHERE f.avg_fragmentation_in_percent >= $(ReorganizePercent)
  AND f.page_count >= $(MinPages)
  AND i.name IS NOT NULL
  AND o.is_ms_shipped = 0;
EXEC sys.sp_executesql @cmd;';
        EXEC sys.sp_executesql @sql;`)}`

const sqlStatistics = `-- Updates statistics on tables that changed since the last update.
SET NOCOUNT ON;

${sqlEachDatabase(`        SET @sql = N'USE ' + QUOTENAME(@name) + N'; EXEC sys.sp_updatestats;';
        EXEC sys.sp_executesql @sql;`)}`

const sqlHistoryCleanup = `-- Deletes backup and job history older than $(KeepDays) days from msdb.
SET NOCOUNT ON;

DECLARE @before datetime = DATEADD(DAY, -$(KeepDays), GETDATE());

EXEC msdb.dbo.sp_delete_backuphistory @oldest_date = @before;
EXEC msdb.dbo.sp_purge_jobhistory @oldest_date = @before;
EXEC msdb.dbo.sysmail_delete_mailitems_sp @sent_before = @before;
`

const rman = (description: string, commands: string) => `#!/bin/bash
# ${description}
# Runs on the database host. DOME sets ORACLE_SID and the variables below.
set -euo pipefail

rman target / <<EOF
RUN {
  ALLOCATE CHANNEL s3 DEVICE TYPE SBT
    PARMS 'SBT_LIBRARY=\${ORACLE_HOME}/lib/libosbws.so,
           ENV=(OSB_WS_PFILE=\${ORACLE_HOME}/dbs/osbws\${ORACLE_SID}.ora)';
${commands}
  RELEASE CHANNEL s3;
}
DELETE NOPROMPT OBSOLETE RECOVERY WINDOW OF \${KeepDays} DAYS DEVICE TYPE SBT;
EOF
`

const pgbackrest = (type: string) => `#!/bin/bash
# pgBackRest ${type} backup to the S3 repository.
# Runs on the database host. DOME sets PGBACKREST_STANZA.
set -euo pipefail

pgbackrest --stanza="\${PGBACKREST_STANZA}" --type=${type} \\
  --process-max="\${Processes}" --log-level-console=info backup

pgbackrest --stanza="\${PGBACKREST_STANZA}" --set=latest verify
`

const db2Backup = (incremental: boolean) => `#!/bin/bash
# Db2 online ${incremental ? "incremental" : "full"} backup, then copy to S3.
# Runs on the database host as the instance owner. DOME sets DB2_DATABASE.
set -euo pipefail

target="\${BackupDir}/\${DB2_DATABASE}"
mkdir -p "\${target}"

db2 connect to "\${DB2_DATABASE}"
db2 "BACKUP DATABASE \${DB2_DATABASE} ONLINE${incremental ? " INCREMENTAL" : ""}
     TO \${target} COMPRESS INCLUDE LOGS WITHOUT PROMPTING"
db2 connect reset

aws s3 sync "\${target}" "\${BackupUrl}/\${DB2_DATABASE}/" --only-show-errors
find "\${target}" -type f -mtime +"\${LocalDays}" -delete
`

const sqlServer: JobDefinition[] = [
  {
    id: "sql-full-s3",
    platform: "SQL Server",
    category: "Backup",
    type: "Full",
    name: "Full backup to S3",
    versions: sqlVersions.s3,
    language: "sql",
    controlM: "DOME_SQL_FULL",
    batchSize: 50,
    parameters: s3Parameters,
    history: history(sqlS3Backup("FULL"), [
      {
        by: "Priya Shah",
        daysAgo: 12,
        comment: "Larger transfer size for big databases",
        undo: [[",\n                 MAXTRANSFERSIZE = 20971520", ""]],
      },
      {
        by: "Sam Rivera",
        daysAgo: 48,
        comment: "Keep going when one database fails",
        undo: [
          [
            "    BEGIN TRY\n        BACKUP DATABASE @name TO URL = @url\n            WITH COMPRESSION, CHECKSUM;\n    END TRY\n    BEGIN CATCH\n        SET @failed += @name + N': ' + ERROR_MESSAGE() + NCHAR(10);\n    END CATCH;\n",
            "    BACKUP DATABASE @name TO URL = @url\n        WITH COMPRESSION, CHECKSUM;\n",
          ],
          [
            "\n\n-- Report every database that failed, after trying them all.\nIF @failed <> N'' THROW 50000, @failed, 1;",
            "",
          ],
          [", @failed nvarchar(max) = N''", ""],
        ],
      },
      { by: "Sam Rivera", daysAgo: 120, comment: "First version" },
    ]),
  },
  {
    id: "sql-full-disk",
    platform: "SQL Server",
    category: "Backup",
    type: "Full",
    name: "Full backup to disk, copied to S3",
    versions: sqlVersions.disk,
    language: "sql",
    controlM: "DOME_SQL_FULL",
    batchSize: 50,
    parameters: diskParameters,
    history: history(sqlDiskBackup("FULL"), [
      {
        by: "Alex Morgan",
        daysAgo: 30,
        comment: "Works on 2008 R2: no FORMAT or THROW",
        undo: [
          [
            "CONVERT(char(8), GETUTCDATE(), 112) + '_'\n    + REPLACE(CONVERT(char(8), GETUTCDATE(), 108), ':', '')",
            "FORMAT(SYSUTCDATETIME(), 'yyyyMMdd_HHmmss')",
          ],
          [
            "IF @failed <> N'' RAISERROR(N'%s', 16, 1, @failed);",
            "IF @failed <> N'' THROW 50000, @failed, 1;",
          ],
        ],
      },
      { by: "Sam Rivera", daysAgo: 120, comment: "First version" },
    ]),
  },
  {
    id: "sql-diff-s3",
    platform: "SQL Server",
    category: "Backup",
    type: "Differential",
    name: "Differential backup to S3",
    versions: sqlVersions.s3,
    language: "sql",
    controlM: "DOME_SQL_DIFF",
    batchSize: 50,
    parameters: s3Parameters,
    history: history(sqlS3Backup("DIFF"), [
      {
        by: "Sam Rivera",
        daysAgo: 48,
        comment: "Skip master",
        undo: [["\n      AND name <> N'master'", ""]],
      },
      { by: "Sam Rivera", daysAgo: 120, comment: "First version" },
    ]),
  },
  {
    id: "sql-diff-disk",
    platform: "SQL Server",
    category: "Backup",
    type: "Differential",
    name: "Differential backup to disk, copied to S3",
    versions: sqlVersions.disk,
    language: "sql",
    controlM: "DOME_SQL_DIFF",
    batchSize: 50,
    parameters: diskParameters,
    history: history(sqlDiskBackup("DIFF"), [
      { by: "Alex Morgan", daysAgo: 30, comment: "First version" },
    ]),
  },
  {
    id: "sql-log-s3",
    platform: "SQL Server",
    category: "Backup",
    type: "Log",
    name: "Log backup to S3",
    versions: sqlVersions.s3,
    language: "sql",
    controlM: "DOME_SQL_LOG",
    batchSize: 100,
    parameters: s3Parameters,
    history: history(sqlS3Backup("LOG"), [
      { by: "Sam Rivera", daysAgo: 120, comment: "First version" },
    ]),
  },
  {
    id: "sql-log-disk",
    platform: "SQL Server",
    category: "Backup",
    type: "Log",
    name: "Log backup to disk, copied to S3",
    versions: sqlVersions.disk,
    language: "sql",
    controlM: "DOME_SQL_LOG",
    batchSize: 100,
    parameters: diskParameters,
    history: history(sqlDiskBackup("LOG"), [
      { by: "Alex Morgan", daysAgo: 30, comment: "First version" },
    ]),
  },
  {
    id: "sql-checkdb",
    platform: "SQL Server",
    category: "Maintenance",
    type: "DBCC CHECKDB",
    name: "DBCC CHECKDB",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_CHECKDB",
    batchSize: 25,
    parameters: [],
    history: history(sqlCheckDb, [
      {
        by: "Jordan Lee",
        daysAgo: 21,
        comment: "Physical checks only, to fit the window",
        undo: [[", PHYSICAL_ONLY", ""]],
      },
      { by: "Jordan Lee", daysAgo: 95, comment: "First version" },
    ]),
  },
  {
    id: "sql-reindex",
    platform: "SQL Server",
    category: "Maintenance",
    type: "Re-index",
    name: "Re-index by fragmentation",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_REINDEX",
    batchSize: 25,
    parameters: [
      ["ReorganizePercent", "10"],
      ["RebuildPercent", "30"],
      ["MinPages", "1000"],
    ],
    history: history(sqlReindex, [
      {
        by: "Chris Nolan",
        daysAgo: 9,
        comment: "Skip small indexes",
        undo: [
          ["\n  AND f.page_count >= $(MinPages)", ""],
          [
            "\n-- Only indexes with at least $(MinPages) pages are worth the work.",
            "",
          ],
        ],
      },
      { by: "Jordan Lee", daysAgo: 95, comment: "First version" },
    ]),
  },
  {
    id: "sql-statistics",
    platform: "SQL Server",
    category: "Maintenance",
    type: "Update statistics",
    name: "Update statistics",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_STATS",
    batchSize: 50,
    parameters: [],
    history: history(sqlStatistics, [
      { by: "Jordan Lee", daysAgo: 95, comment: "First version" },
    ]),
  },
  {
    id: "sql-history-cleanup",
    platform: "SQL Server",
    category: "Maintenance",
    type: "History cleanup",
    name: "msdb history cleanup",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_CLEANUP",
    batchSize: 50,
    parameters: [["KeepDays", "60"]],
    history: history(sqlHistoryCleanup, [
      { by: "Taylor Kim", daysAgo: 70, comment: "First version" },
    ]),
  },
]

const oracle: JobDefinition[] = [
  {
    id: "ora-level0",
    platform: "Oracle",
    category: "Backup",
    type: "Level 0",
    name: "RMAN level 0 to S3",
    versions: [],
    language: "shell",
    controlM: "DOME_ORA_L0",
    batchSize: 20,
    parameters: [["KeepDays", "35"]],
    history: history(
      rman(
        "RMAN level 0 (full) backup to S3.",
        "  BACKUP INCREMENTAL LEVEL 0 DATABASE FILESPERSET 4\n    PLUS ARCHIVELOG DELETE INPUT;\n  BACKUP CURRENT CONTROLFILE SPFILE;"
      ),
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
  {
    id: "ora-level1",
    platform: "Oracle",
    category: "Backup",
    type: "Level 1",
    name: "RMAN level 1 to S3",
    versions: [],
    language: "shell",
    controlM: "DOME_ORA_L1",
    batchSize: 20,
    parameters: [["KeepDays", "14"]],
    history: history(
      rman(
        "RMAN level 1 (incremental) backup to S3.",
        "  BACKUP INCREMENTAL LEVEL 1 DATABASE FILESPERSET 4;\n  BACKUP CURRENT CONTROLFILE;"
      ),
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
  {
    id: "ora-archivelog",
    platform: "Oracle",
    category: "Backup",
    type: "Archive log",
    name: "RMAN archive logs to S3",
    versions: [],
    language: "shell",
    controlM: "DOME_ORA_ARCH",
    batchSize: 50,
    parameters: [["KeepDays", "14"]],
    history: history(
      rman(
        "Backs up archive logs to S3, then frees the recovery area.",
        "  BACKUP ARCHIVELOG ALL NOT BACKED UP 1 TIMES DELETE INPUT;"
      ),
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
  {
    id: "ora-stats",
    platform: "Oracle",
    category: "Maintenance",
    type: "Gather statistics",
    name: "Gather stale statistics",
    versions: [],
    language: "sql",
    controlM: "DOME_ORA_STATS",
    batchSize: 20,
    parameters: [],
    history: history(
      `-- Gathers statistics on objects whose statistics are stale.
BEGIN
  DBMS_STATS.GATHER_DATABASE_STATS(
    options          => 'GATHER STALE',
    estimate_percent => DBMS_STATS.AUTO_SAMPLE_SIZE,
    cascade          => TRUE,
    degree           => 4);
END;
/
`,
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
  {
    id: "ora-index-rebuild",
    platform: "Oracle",
    category: "Maintenance",
    type: "Index rebuild",
    name: "Rebuild unusable indexes",
    versions: [],
    language: "sql",
    controlM: "DOME_ORA_INDEX",
    batchSize: 20,
    parameters: [],
    history: history(
      `-- Rebuilds indexes left unusable by partition maintenance or direct loads.
BEGIN
  FOR i IN (SELECT owner, index_name FROM dba_indexes
            WHERE status = 'UNUSABLE'
              AND owner NOT IN (SELECT username FROM dba_users
                                WHERE oracle_maintained = 'Y'))
  LOOP
    EXECUTE IMMEDIATE 'ALTER INDEX "' || i.owner || '"."' || i.index_name
                   || '" REBUILD ONLINE';
  END LOOP;
END;
/
`,
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
  {
    id: "ora-validate",
    platform: "Oracle",
    category: "Maintenance",
    type: "Structure check",
    name: "RMAN validate",
    versions: [],
    language: "shell",
    controlM: "DOME_ORA_VALIDATE",
    batchSize: 10,
    parameters: [],
    history: history(
      `#!/bin/bash
# Checks every datafile for physical and logical corruption.
set -euo pipefail

rman target / <<EOF
VALIDATE CHECK LOGICAL DATABASE;
EOF

sqlplus -s / as sysdba <<EOF
WHENEVER SQLERROR EXIT FAILURE
SET HEADING OFF FEEDBACK OFF
SELECT 'Corrupt blocks: ' || COUNT(*) FROM v\\$database_block_corruption;
EOF
`,
      [{ by: "Robin Patel", daysAgo: 60, comment: "First version" }]
    ),
  },
]

const postgres: JobDefinition[] = [
  {
    id: "pg-full",
    platform: "PostgreSQL",
    category: "Backup",
    type: "Full",
    name: "pgBackRest full",
    versions: [],
    language: "shell",
    controlM: "DOME_PG_FULL",
    batchSize: 20,
    parameters: [["Processes", "4"]],
    history: history(pgbackrest("full"), [
      { by: "Casey Brooks", daysAgo: 40, comment: "First version" },
    ]),
  },
  {
    id: "pg-diff",
    platform: "PostgreSQL",
    category: "Backup",
    type: "Differential",
    name: "pgBackRest differential",
    versions: [],
    language: "shell",
    controlM: "DOME_PG_DIFF",
    batchSize: 20,
    parameters: [["Processes", "2"]],
    history: history(pgbackrest("diff"), [
      { by: "Casey Brooks", daysAgo: 40, comment: "First version" },
    ]),
  },
  {
    id: "pg-snapshot-check",
    platform: "PostgreSQL",
    category: "Backup",
    type: "AWS snapshot",
    name: "Check AWS snapshots",
    versions: [],
    language: "shell",
    controlM: "DOME_PG_SNAPCHECK",
    batchSize: 50,
    parameters: [["MaxAgeHours", "26"]],
    history: history(
      `#!/bin/bash
# AWS takes RDS and Aurora backups itself. This only checks that the newest
# automated snapshot is recent. DOME sets DB_IDENTIFIER and AWS_REGION.
set -euo pipefail

latest=$(aws rds describe-db-snapshots \\
  --db-instance-identifier "\${DB_IDENTIFIER}" --snapshot-type automated \\
  --query 'max_by(DBSnapshots, &SnapshotCreateTime).SnapshotCreateTime' \\
  --output text)

age_hours=$(( ( $(date +%s) - $(date -d "\${latest}" +%s) ) / 3600 ))
if (( age_hours > MaxAgeHours )); then
  echo "Newest snapshot is \${age_hours} hours old." >&2
  exit 1
fi
`,
      [{ by: "Casey Brooks", daysAgo: 40, comment: "First version" }]
    ),
  },
  {
    id: "pg-vacuum",
    platform: "PostgreSQL",
    category: "Maintenance",
    type: "VACUUM ANALYZE",
    name: "VACUUM ANALYZE",
    versions: [],
    language: "shell",
    controlM: "DOME_PG_VACUUM",
    batchSize: 20,
    parameters: [["Jobs", "4"]],
    history: history(
      `#!/bin/bash
# Vacuums and analyzes every database. DOME sets PGHOST and PGUSER.
set -euo pipefail

vacuumdb --all --analyze --skip-locked --jobs="\${Jobs}"
`,
      [{ by: "Casey Brooks", daysAgo: 40, comment: "First version" }]
    ),
  },
  {
    id: "pg-reindex",
    platform: "PostgreSQL",
    category: "Maintenance",
    type: "Reindex",
    name: "Reindex bloated indexes",
    versions: ["17", "18"],
    language: "pgsql",
    controlM: "DOME_PG_REINDEX",
    batchSize: 20,
    parameters: [["MinBloatPercent", "30"]],
    history: history(
      `-- Rebuilds indexes that have grown well past their ideal size.
-- Needs the pgstattuple extension.
DO $$
DECLARE
  idx regclass;
BEGIN
  FOR idx IN
    SELECT c.oid::regclass
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND (pgstatindex(c.oid)).avg_leaf_density < 100 - :MinBloatPercent
  LOOP
    RAISE NOTICE 'Reindexing %', idx;
    EXECUTE format('REINDEX INDEX CONCURRENTLY %s', idx);
  END LOOP;
END $$;
`,
      [{ by: "Casey Brooks", daysAgo: 40, comment: "First version" }]
    ),
  },
  {
    id: "pg-reindex-16",
    platform: "PostgreSQL",
    category: "Maintenance",
    type: "Reindex",
    name: "Reindex every database (16)",
    versions: ["16"],
    language: "shell",
    controlM: "DOME_PG_REINDEX",
    batchSize: 20,
    parameters: [["Jobs", "2"]],
    history: history(
      `#!/bin/bash
# PostgreSQL 16 doesn't have pgstatindex on every host we run, so this
# rebuilds everything, one table at a time.
set -euo pipefail

reindexdb --all --concurrently --jobs="\${Jobs}"
`,
      [{ by: "Casey Brooks", daysAgo: 40, comment: "First version" }]
    ),
  },
  {
    id: "pg-amcheck",
    platform: "PostgreSQL",
    category: "Maintenance",
    type: "Integrity check",
    name: "pg_amcheck",
    versions: [],
    language: "shell",
    controlM: "DOME_PG_AMCHECK",
    batchSize: 10,
    parameters: [["Jobs", "2"]],
    history: history(
      `#!/bin/bash
# Checks tables and B-tree indexes in every database for corruption.
set -euo pipefail

pg_amcheck --all --heapallindexed --jobs="\${Jobs}" --install-missing
`,
      [{ by: "Casey Brooks", daysAgo: 40, comment: "First version" }]
    ),
  },
]

const db2: JobDefinition[] = [
  {
    id: "db2-full",
    platform: "Db2",
    category: "Backup",
    type: "Full",
    name: "Online full backup",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_FULL",
    batchSize: 10,
    parameters: [
      ["BackupUrl", "s3://dome-backups/db2"],
      ["BackupDir", "/db2backup"],
      ["LocalDays", "2"],
    ],
    history: history(db2Backup(false), [
      { by: "Taylor Kim", daysAgo: 75, comment: "First version" },
    ]),
  },
  {
    id: "db2-incremental",
    platform: "Db2",
    category: "Backup",
    type: "Incremental",
    name: "Online incremental backup",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_INCR",
    batchSize: 10,
    parameters: [
      ["BackupUrl", "s3://dome-backups/db2"],
      ["BackupDir", "/db2backup"],
      ["LocalDays", "2"],
    ],
    history: history(db2Backup(true), [
      { by: "Taylor Kim", daysAgo: 75, comment: "First version" },
    ]),
  },
  {
    id: "db2-runstats",
    platform: "Db2",
    category: "Maintenance",
    type: "RUNSTATS",
    name: "RUNSTATS on user tables",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_RUNSTATS",
    batchSize: 10,
    parameters: [],
    history: history(
      `#!/bin/bash
# Runs RUNSTATS on every user table. DOME sets DB2_DATABASE.
set -euo pipefail

db2 connect to "\${DB2_DATABASE}"
db2 -x "SELECT RTRIM(TABSCHEMA) || '.' || TABNAME FROM SYSCAT.TABLES
        WHERE TYPE = 'T' AND TABSCHEMA NOT LIKE 'SYS%'" |
while read -r table; do
  db2 "RUNSTATS ON TABLE \${table} WITH DISTRIBUTION AND DETAILED INDEXES ALL"
done
db2 connect reset
`,
      [{ by: "Taylor Kim", daysAgo: 75, comment: "First version" }]
    ),
  },
  {
    id: "db2-reorg",
    platform: "Db2",
    category: "Maintenance",
    type: "REORG",
    name: "REORG what REORGCHK flags",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_REORG",
    batchSize: 10,
    parameters: [],
    history: history(
      `#!/bin/bash
# Reorganizes the tables REORGCHK flags. DOME sets DB2_DATABASE.
set -euo pipefail

db2 connect to "\${DB2_DATABASE}"
db2 "CALL SYSPROC.REORGCHK_TB_STATS('T', 'ALL')"
db2 -x "SELECT RTRIM(TABSCHEMA) || '.' || TABNAME FROM SESSION.TB_STATS
        WHERE REORG LIKE '%*%' AND TABSCHEMA NOT LIKE 'SYS%'" |
while read -r table; do
  db2 "REORG TABLE \${table} INPLACE ALLOW WRITE ACCESS"
done
db2 connect reset
`,
      [{ by: "Taylor Kim", daysAgo: 75, comment: "First version" }]
    ),
  },
  {
    id: "db2-inspect",
    platform: "Db2",
    category: "Maintenance",
    type: "Integrity check",
    name: "INSPECT CHECK DATABASE",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_INSPECT",
    batchSize: 5,
    parameters: [],
    history: history(
      `#!/bin/bash
# Checks the whole database for damage, then formats the results.
set -euo pipefail

db2 connect to "\${DB2_DATABASE}"
db2 "INSPECT CHECK DATABASE RESULTS KEEP inspect.out"
db2 connect reset
db2inspf "$(db2 get dbm cfg | awk '/DIAGPATH/ {print $NF}')/inspect.out" inspect.txt
`,
      [{ by: "Taylor Kim", daysAgo: 75, comment: "First version" }]
    ),
  },
]

const snowflake: JobDefinition[] = [
  {
    id: "snow-clone",
    platform: "Snowflake",
    category: "Backup",
    type: "Nightly clone",
    name: "Nightly zero-copy clone",
    versions: [],
    language: "sql",
    controlM: "DOME_SNOW_CLONE",
    batchSize: 10,
    parameters: [["KeepDays", "7"]],
    history: history(
      `-- Clones every database as BACKUP_<name>_<date>, then drops old clones.
EXECUTE IMMEDIATE $$
DECLARE
  dbs CURSOR FOR
    SELECT database_name FROM snowflake.information_schema.databases
    WHERE database_name NOT LIKE 'BACKUP\\\\_%' AND type = 'STANDARD';
  stamp VARCHAR DEFAULT TO_CHAR(CURRENT_DATE, 'YYYYMMDD');
BEGIN
  FOR db IN dbs DO
    EXECUTE IMMEDIATE 'CREATE DATABASE BACKUP_' || db.database_name || '_'
      || stamp || ' CLONE ' || db.database_name;
  END FOR;
  -- Then drop clones older than $KeepDays days.
  RETURN 'Done';
END;
$$;
`,
      [{ by: "Chris Nolan", daysAgo: 25, comment: "First version" }]
    ),
  },
]

// Jobs outside Backups and Maintenance: checks, reports and housekeeping.
const sqlServerOther: JobDefinition[] = [
  {
    id: "sql-disk-space",
    platform: "SQL Server",
    category: "Monitoring",
    type: "Disk space",
    name: "Disk space check",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_DISKSPACE",
    batchSize: 100,
    schedule: "Every 30 min",
    parameters: [["MinFreePercent", "15"]],
    history: history(
      `-- Fails when a volume holding database files is low on free space.
SET NOCOUNT ON;

DECLARE @low nvarchar(max) = N'';

SELECT @low += v.volume_mount_point + N' has '
    + CAST(CAST(100.0 * v.available_bytes / v.total_bytes AS int) AS nvarchar(3))
    + N'% free' + NCHAR(10)
FROM (SELECT DISTINCT s.volume_mount_point, s.available_bytes, s.total_bytes
      FROM sys.master_files f
      CROSS APPLY sys.dm_os_volume_stats(f.database_id, f.file_id) s) v
WHERE 100.0 * v.available_bytes / v.total_bytes < $(MinFreePercent);

IF @low <> N'' RAISERROR(N'%s', 16, 1, @low);
`,
      [{ by: "Jordan Lee", daysAgo: 50, comment: "First version" }]
    ),
  },
  {
    id: "sql-blocking",
    platform: "SQL Server",
    category: "Monitoring",
    type: "Blocking",
    name: "Long blocking check",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_BLOCKING",
    batchSize: 100,
    schedule: "Every 5 min",
    parameters: [["MaxWaitSeconds", "300"]],
    history: history(
      `-- Lists sessions blocked for longer than $(MaxWaitSeconds) seconds.
SET NOCOUNT ON;

SELECT r.session_id, r.blocking_session_id, DB_NAME(r.database_id) AS database_name,
       r.wait_type, r.wait_time / 1000 AS wait_seconds, t.text AS statement
FROM sys.dm_exec_requests r
CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
WHERE r.blocking_session_id <> 0
  AND r.wait_time >= $(MaxWaitSeconds) * 1000;

IF @@ROWCOUNT > 0
    RAISERROR(N'Sessions have been blocked for over $(MaxWaitSeconds) seconds.', 16, 1);
`,
      [{ by: "Chris Nolan", daysAgo: 18, comment: "First version" }]
    ),
  },
  {
    id: "sql-sysadmins",
    platform: "SQL Server",
    category: "Security",
    type: "Privileged logins",
    name: "sysadmin members report",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_SYSADMIN",
    batchSize: 100,
    schedule: "Mon 6:00 AM",
    parameters: [],
    history: history(
      `-- Lists everyone with sysadmin, for the weekly access review.
SET NOCOUNT ON;

SELECT p.name, p.type_desc, p.is_disabled, p.create_date, p.modify_date
FROM sys.server_role_members m
JOIN sys.server_principals r ON r.principal_id = m.role_principal_id
JOIN sys.server_principals p ON p.principal_id = m.member_principal_id
WHERE r.name = N'sysadmin'
ORDER BY p.name;
`,
      [{ by: "Taylor Kim", daysAgo: 64, comment: "First version" }]
    ),
  },
  {
    id: "sql-orphaned-users",
    platform: "SQL Server",
    category: "Security",
    type: "Orphaned users",
    name: "Orphaned users report",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_ORPHANS",
    batchSize: 100,
    schedule: "Mon 6:00 AM",
    parameters: [],
    history: history(
      `-- Lists database users whose login no longer exists.
SET NOCOUNT ON;

DECLARE @sql nvarchar(max) = N'';

SELECT @sql += N'SELECT N' + QUOTENAME(name, '''') + N' AS database_name, u.name
FROM ' + QUOTENAME(name) + N'.sys.database_principals u
LEFT JOIN sys.server_principals l ON l.sid = u.sid
WHERE u.type IN (''S'', ''U'') AND u.principal_id > 4 AND l.sid IS NULL
UNION ALL '
FROM sys.databases WHERE state_desc = N'ONLINE';

SET @sql = LEFT(@sql, LEN(@sql) - LEN(N'UNION ALL'));
EXEC sys.sp_executesql @sql;
`,
      [{ by: "Taylor Kim", daysAgo: 64, comment: "First version" }]
    ),
  },
  {
    id: "sql-cycle-errorlog",
    platform: "SQL Server",
    category: "General",
    type: "Cycle error log",
    name: "Cycle error log",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_ERRORLOG",
    batchSize: 100,
    schedule: "Daily 12:00 AM",
    parameters: [],
    history: history(
      `-- Starts new error logs each day so they stay small enough to read.
EXEC sys.sp_cycle_errorlog;
EXEC msdb.dbo.sp_cycle_agent_errorlog;
`,
      [{ by: "Sam Rivera", daysAgo: 110, comment: "First version" }]
    ),
  },
  {
    id: "sql-config-snapshot",
    platform: "SQL Server",
    category: "General",
    type: "Configuration snapshot",
    name: "Capture server configuration",
    versions: [],
    language: "sql",
    controlM: "DOME_SQL_CONFIG",
    batchSize: 100,
    schedule: "Daily 5:00 AM",
    parameters: [],
    history: history(
      `-- Returns server settings so DOME can track changes over time.
SET NOCOUNT ON;

SELECT name, CAST(value_in_use AS nvarchar(100)) AS value
FROM sys.configurations
UNION ALL
SELECT N'collation', CAST(SERVERPROPERTY('Collation') AS nvarchar(100))
UNION ALL
SELECT N'product_update', CAST(SERVERPROPERTY('ProductUpdateLevel') AS nvarchar(100));
`,
      [{ by: "Alex Morgan", daysAgo: 22, comment: "First version" }]
    ),
  },
]

const oracleOther: JobDefinition[] = [
  {
    id: "ora-expiring-passwords",
    platform: "Oracle",
    category: "Security",
    type: "Expiring passwords",
    name: "Expiring passwords report",
    versions: [],
    language: "sql",
    controlM: "DOME_ORA_PWEXPIRY",
    batchSize: 20,
    schedule: "Mon 6:00 AM",
    parameters: [["WithinDays", "14"]],
    history: history(
      `-- Lists accounts whose passwords expire soon.
SELECT username, account_status, expiry_date
FROM dba_users
WHERE expiry_date < SYSDATE + &WithinDays
  AND oracle_maintained = 'N'
ORDER BY expiry_date;
`,
      [{ by: "Robin Patel", daysAgo: 33, comment: "First version" }]
    ),
  },
  {
    id: "ora-tablespace",
    platform: "Oracle",
    category: "Monitoring",
    type: "Tablespace usage",
    name: "Tablespace usage check",
    versions: [],
    language: "sql",
    controlM: "DOME_ORA_TABLESPACE",
    batchSize: 20,
    schedule: "Hourly",
    parameters: [["MaxUsedPercent", "85"]],
    history: history(
      `-- Lists tablespaces fuller than &MaxUsedPercent percent.
SELECT tablespace_name, ROUND(used_percent, 1) AS used_percent
FROM dba_tablespace_usage_metrics
WHERE used_percent > &MaxUsedPercent
ORDER BY used_percent DESC;
`,
      [{ by: "Robin Patel", daysAgo: 33, comment: "First version" }]
    ),
  },
]

const postgresOther: JobDefinition[] = [
  {
    id: "pg-replication-lag",
    platform: "PostgreSQL",
    category: "Monitoring",
    type: "Replication lag",
    name: "Replication lag check",
    versions: [],
    language: "pgsql",
    controlM: "DOME_PG_REPLAG",
    batchSize: 50,
    schedule: "Every 5 min",
    parameters: [["MaxLagSeconds", "60"]],
    history: history(
      `-- Lists replicas that are behind by more than :MaxLagSeconds seconds.
SELECT application_name, client_addr, state,
       EXTRACT(EPOCH FROM replay_lag) AS lag_seconds
FROM pg_stat_replication
WHERE replay_lag > make_interval(secs => :MaxLagSeconds);
`,
      [{ by: "Casey Brooks", daysAgo: 12, comment: "First version" }]
    ),
  },
]

const db2Other: JobDefinition[] = [
  {
    id: "db2-prune-history",
    platform: "Db2",
    category: "General",
    type: "Prune history",
    name: "Prune recovery history",
    versions: [],
    language: "shell",
    controlM: "DOME_DB2_PRUNE",
    batchSize: 10,
    schedule: "Sun 6:00 AM",
    parameters: [["KeepDays", "35"]],
    history: history(
      `#!/bin/bash
# Removes recovery history older than the backups we keep.
set -euo pipefail

before=$(date -d "-\${KeepDays} days" +%Y%m%d)
db2 connect to "\${DB2_DATABASE}"
db2 "PRUNE HISTORY \${before} AND DELETE"
db2 connect reset
`,
      [{ by: "Taylor Kim", daysAgo: 40, comment: "First version" }]
    ),
  },
]

const snowflakeOther: JobDefinition[] = [
  {
    id: "snow-credit-usage",
    platform: "Snowflake",
    category: "Monitoring",
    type: "Credit usage",
    name: "Daily credit usage report",
    versions: [],
    language: "sql",
    controlM: "DOME_SNOW_CREDITS",
    batchSize: 10,
    schedule: "Daily 7:00 AM",
    parameters: [],
    history: history(
      `-- Credits used yesterday by each warehouse.
SELECT warehouse_name, ROUND(SUM(credits_used), 2) AS credits
FROM snowflake.account_usage.warehouse_metering_history
WHERE start_time >= DATEADD(day, -1, CURRENT_DATE)
  AND start_time < CURRENT_DATE
GROUP BY warehouse_name
ORDER BY credits DESC;
`,
      [{ by: "Chris Nolan", daysAgo: 25, comment: "First version" }]
    ),
  },
  {
    id: "snow-accountadmins",
    platform: "Snowflake",
    category: "Security",
    type: "Privileged users",
    name: "ACCOUNTADMIN grants report",
    versions: [],
    language: "sql",
    controlM: "DOME_SNOW_ADMINS",
    batchSize: 10,
    schedule: "Mon 6:00 AM",
    parameters: [],
    history: history(
      `-- Lists users granted ACCOUNTADMIN, for the weekly access review.
SELECT grantee_name, granted_by, created_on
FROM snowflake.account_usage.grants_to_users
WHERE role = 'ACCOUNTADMIN' AND deleted_on IS NULL
ORDER BY grantee_name;
`,
      [{ by: "Chris Nolan", daysAgo: 25, comment: "First version" }]
    ),
  },
]

export const jobLibrary: Record<Platform, JobDefinition[]> = {
  "SQL Server": [...sqlServer, ...sqlServerOther],
  Oracle: [...oracle, ...oracleOther],
  PostgreSQL: [...postgres, ...postgresOther],
  Db2: [...db2, ...db2Other],
  Snowflake: [...snowflake, ...snowflakeOther],
}

// A script for one version, and which revision: Full backup SQL 2012 v1.
export function scriptNameFor(definition: JobDefinition, version: string) {
  const what =
    definition.category === "Backup"
      ? `${definition.type} backup`
      : definition.type
  return `${what} SQL ${version} v${definition.history[0].number}`
}

export const supportsVersion = (definition: JobDefinition, version: string) =>
  !definition.versions.length || definition.versions.includes(version)

// The definitions a server could run for one type of job.
export const choicesFor = (platform: Platform, type: string, version: string) =>
  jobLibrary[platform].filter(
    (definition) =>
      definition.type === type && supportsVersion(definition, version)
  )

export function versionLabel({ versions }: JobDefinition) {
  if (!versions.length) return "All versions"
  return versions.length === 1
    ? versions[0]
    : `${versions[0]} – ${versions[versions.length - 1]}`
}

// Mockup only: adds a version in memory, so it's gone after a reload.
export function saveScript(
  definition: JobDefinition,
  script: string,
  comment: string
) {
  const version: ScriptVersion = {
    number: definition.history[0].number + 1,
    script,
    savedBy: "You",
    savedAt: new Date(),
    comment,
  }
  definition.history.unshift(version)
  return version
}
