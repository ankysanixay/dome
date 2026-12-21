// Sample backup jobs. All of it is made up.
import type { Platform } from "@/mocks/platforms"
import type { InventoryItem } from "@/mocks/inventory"
import {
  buildJobs,
  daily,
  everyMinutes,
  weekly,
  type Job,
  type Problems,
  type Task,
} from "@/mocks/jobs"

export type BackupJob = Job & {
  // Size of the last good backup.
  sizeGb: number
  destination: string
  retention: string
}

type BackupTask = Task & {
  // Share of the database's size that each backup takes up.
  share: number
  retention: string
}

const notDevelopment = ({ environment }: InventoryItem) =>
  environment !== "Development"
const isManaged = ({ hosting }: InventoryItem) =>
  hosting === "RDS" || hosting === "Aurora"
const isSelfManaged = (instance: InventoryItem) => !isManaged(instance)

const tasks: Record<Platform, BackupTask[]> = {
  "SQL Server": [
    {
      task: "Full",
      command: "BACKUP DATABASE WITH COMPRESSION, CHECKSUM",
      when: weekly("Sun", 0),
      minutes: 85,
      error: "The backup couldn't be written to its destination.",
      share: 0.4,
      retention: "35 days",
    },
    {
      task: "Differential",
      command: "BACKUP DATABASE WITH DIFFERENTIAL, COMPRESSION, CHECKSUM",
      when: daily(20),
      minutes: 20,
      error: "There's no current full backup to base it on.",
      share: 0.06,
      retention: "14 days",
    },
    {
      task: "Log",
      command: "BACKUP LOG WITH COMPRESSION, CHECKSUM",
      when: everyMinutes(15),
      minutes: 2,
      error: "The backup couldn't be written to its destination.",
      // Development databases use the simple recovery model.
      appliesTo: notDevelopment,
      share: 0.002,
      retention: "14 days",
    },
  ],
  Oracle: [
    {
      task: "Level 0",
      command: "RMAN BACKUP INCREMENTAL LEVEL 0 DATABASE",
      when: weekly("Sun", 0),
      minutes: 120,
      error: "The backup couldn't be written to its destination.",
      share: 0.4,
      retention: "35 days",
    },
    {
      task: "Level 1",
      command: "RMAN BACKUP INCREMENTAL LEVEL 1 DATABASE",
      when: daily(20),
      minutes: 25,
      error: "The backup couldn't be written to its destination.",
      share: 0.05,
      retention: "14 days",
    },
    {
      task: "Archive log",
      command: "RMAN BACKUP ARCHIVELOG ALL",
      when: everyMinutes(60),
      minutes: 3,
      error: "The recovery area is full.",
      appliesTo: notDevelopment,
      share: 0.004,
      retention: "14 days",
    },
  ],
  PostgreSQL: [
    {
      task: "Full",
      command: "pgbackrest backup --type=full",
      when: weekly("Sun", 0),
      minutes: 60,
      error: "The backup couldn't be written to its destination.",
      appliesTo: isSelfManaged,
      share: 0.4,
      retention: "35 days",
    },
    {
      task: "Differential",
      command: "pgbackrest backup --type=diff",
      when: daily(20),
      minutes: 15,
      error: "The backup couldn't be written to its destination.",
      appliesTo: isSelfManaged,
      share: 0.06,
      retention: "14 days",
    },
    {
      task: "AWS snapshot",
      command: "Automated backup, run by AWS",
      when: daily(4),
      minutes: 12,
      error: "AWS couldn't create the snapshot.",
      appliesTo: isManaged,
      share: 0.5,
      retention: "35 days",
    },
  ],
  Db2: [
    {
      task: "Full",
      command: "BACKUP DATABASE ONLINE COMPRESS INCLUDE LOGS",
      when: weekly("Sun", 0),
      minutes: 75,
      error: "The backup couldn't be written to its destination.",
      share: 0.4,
      retention: "35 days",
    },
    {
      task: "Incremental",
      command: "BACKUP DATABASE ONLINE INCREMENTAL COMPRESS INCLUDE LOGS",
      when: daily(20),
      minutes: 18,
      error: "The backup couldn't be written to its destination.",
      share: 0.06,
      retention: "14 days",
    },
  ],
  Snowflake: [
    {
      task: "Nightly clone",
      command: "CREATE DATABASE CLONE",
      when: daily(1),
      minutes: 3,
      error: "The role can't create databases.",
      share: 0,
      retention: "7 days",
    },
  ],
}

const problems: Problems = {
  "SQLPRD-049/Full": "Failed",
  "SQLPRD-064/Log": "Failed",
  "SQLUAT-030/Differential": "Failed",
  "SQLPRD-088/Differential": "Overdue",
  "SQLUAT-106/Full": "Running",
  "ORAPRD-008/Archive log": "Failed",
  "PGPRD-004/Full": "Failed",
  "DB2PRD-001/Incremental": "Overdue",
}

const databaseSizes = [180, 420, 950, 260, 1600, 75, 640]

function build(platform: Platform): BackupJob[] {
  return buildJobs(platform, tasks[platform], problems).map((job) => {
    const { share, retention } = tasks[platform].find(
      ({ task }) => task === job.task
    )!
    const number = Number(job.instance.slice(-3))
    const isSnapshot = job.task === "AWS snapshot"
    return {
      ...job,
      sizeGb: databaseSizes[number % databaseSizes.length] * share,
      destination:
        platform === "Snowflake"
          ? "Same account"
          : isSnapshot
            ? "Managed by AWS"
            : `s3://dome-backups/${job.instance.toLowerCase()}/`,
      retention,
    }
  })
}

export const backupJobs: Record<Platform, BackupJob[]> = {
  "SQL Server": build("SQL Server"),
  Oracle: build("Oracle"),
  PostgreSQL: build("PostgreSQL"),
  Db2: build("Db2"),
  Snowflake: build("Snowflake"),
}
