// Who can reach each SQL instance and database: logins, database users and
// their roles, as the collector reads them from sys.server_principals,
// sys.database_principals and the role and permission views. Last logins
// come from a login audit on each instance. Built to match each instance's
// security checks, such as how many logins are sysadmins. All made up.
import type { SecurityCheck } from "@/mocks/health"
import { people } from "@/mocks/people"

export type LoginType = "Windows user" | "Windows group" | "SQL login"

export type Login = {
  name: string
  type: LoginType
  // Fixed server roles, such as sysadmin.
  serverRoles: string[]
  disabled: boolean
  // SQL logins only; null for Windows logins, which follow AD's policy.
  passwordPolicy: boolean | null
  passwordExpiry: boolean | null
  created: Date
  // Null when the audit has never seen it sign in.
  lastLogin: Date | null
  // How many of the instance's databases it has a user in.
  databases: number
}

export type UserType = "SQL user" | "Windows user" | "Windows group"

export type DatabaseUser = {
  name: string
  // The login it maps to; null for guest and for orphaned users.
  login: string | null
  type: UserType
  roles: string[]
  // Granted outside of roles, such as "EXECUTE on schema dbo".
  permissions: string[]
  // Its login is gone, so nobody can sign in as it.
  orphaned: boolean
  // Only guest can be disabled, by revoking CONNECT.
  disabled: boolean
}

// Logins unused this long are worth removing.
export const UNUSED_DAYS = 90

const DAY = 24 * 60 * 60 * 1000
const ago = (ms: number) => new Date(Date.now() - ms)

export const isUnused = (login: Login) =>
  !login.disabled &&
  (!login.lastLogin ||
    Date.now() - login.lastLogin.getTime() > UNUSED_DAYS * DAY)

// "Jordan Lee" as an AD account: CORP\jordan.lee.
const account = (name: string) =>
  `CORP\\${name.toLowerCase().replace(/\s/g, ".")}`

// The team's own AD accounts, from the directory.
export const staffAccounts = people
  .filter(({ name }) => name !== "Service desk")
  .map(({ name }) => account(name))
const staff = staffAccounts

function countFrom(checks: SecurityCheck[], check: string) {
  const found = checks.find((other) => other.check === check)
  if (!found || found.passed) return 0
  return Number(found.detail.match(/\d+/)?.[0] ?? 1)
}

const failed = (checks: SecurityCheck[], check: string) =>
  checks.some((other) => other.check === check && !other.passed)

// The logins on one instance. `app` is the main application, lowercase
// with no spaces, such as "billing".
export function buildLogins({
  checks,
  index,
  app,
  appName,
  serviceAccount,
  agentAccount,
}: {
  checks: SecurityCheck[]
  index: number
  app: string
  appName: string
  serviceAccount: string
  agentAccount: string
}): Login[] {
  const sysadmins = Math.max(
    3,
    Number(
      checks
        .find(({ check }) => check === "Sysadmin members")
        ?.detail.match(/\d+/)?.[0] ?? 3
    )
  )
  const saEnabled = failed(checks, "sa login disabled")
  const noPolicy = countFrom(checks, "Password policy on SQL logins")
  const unused = countFrom(checks, "No unused logins")
  const group = appName.replace(/\s/g, "")

  const login = (
    name: string,
    type: LoginType,
    serverRoles: string[] = []
  ): Login => ({
    name,
    type,
    serverRoles,
    disabled: false,
    passwordPolicy: type === "SQL login" ? true : null,
    passwordExpiry: type === "SQL login" ? false : null,
    created: ago((400 + ((index * 37 + name.length * 11) % 1500)) * DAY),
    // Most sign in all the time.
    lastLogin: ago(((index + name.length * 7) % 600) * 60 * 1000),
    databases: 0,
  })

  // Sysadmins, in the order a team usually adds them.
  const pool: [string, LoginType][] = [
    ["sa", "SQL login"],
    ["CORP\\SQL-DBAs", "Windows group"],
    [agentAccount, "Windows user"],
    [serviceAccount, "Windows user"],
    ...staff.map((name): [string, LoginType] => [name, "Windows user"]),
  ]
  const logins = pool
    .slice(0, sysadmins)
    .map(([name, type]) => login(name, type, ["sysadmin"]))
  const has = (name: string) => logins.some((other) => other.name === name)
  const add = (name: string, type: LoginType, roles: string[] = []) => {
    if (!has(name)) logins.push(login(name, type, roles))
  }
  add(agentAccount, "Windows user")
  add(serviceAccount, "Windows user")
  add("CORP\\svc-dome$", "Windows user")
  add(`CORP\\${group}-Support`, "Windows group")
  add(`CORP\\${group}-Readers`, "Windows group")
  if (index % 3 === 0)
    add("CORP\\SQL-Security-Admins", "Windows group", ["securityadmin"])

  // Application logins, then older ones that tend to skip the policy.
  const sqlNames = [
    `app_${app}`,
    `report_${app}`,
    `etl_${app}`,
    `vendor_${app}`,
    `legacy_${app}`,
  ]
  // Enough to have as many skipping the policy, and as many unused, as the
  // checks found.
  const sqlCount = Math.max(noPolicy, unused, 1 + (index % 4))
  for (const name of sqlNames.slice(0, sqlCount)) add(name, "SQL login")
  const sqlLogins = logins.filter(
    ({ type, name }) => type === "SQL login" && name !== "sa"
  )
  if (noPolicy)
    for (const each of sqlLogins.slice(-noPolicy)) {
      each.passwordPolicy = false
      each.passwordExpiry = false
    }

  // A few people with their own login outside the groups.
  const others = staff.filter((name) => !has(name))
  for (const name of others.slice(0, 1 + (index % 3))) add(name, "Windows user")

  const sa = logins.find(({ name }) => name === "sa")!
  sa.disabled = !saEnabled
  sa.lastLogin = saEnabled ? ago(3 * DAY) : null
  // Now and then someone who left has their login disabled, not dropped.
  if (index % 11 === 4) {
    const leaver = logins.find(
      ({ name, serverRoles }) =>
        staff.includes(name) && serverRoles.length === 0
    )
    if (leaver) leaver.disabled = true
  }

  // The unused ones: people first, then application logins. Service
  // accounts and groups are always in use.
  const candidates = [
    ...logins.filter(({ name, disabled }) => staff.includes(name) && !disabled),
    ...logins.filter(({ type, name }) => type === "SQL login" && name !== "sa"),
  ].reverse()
  candidates.slice(0, unused).forEach((each, at) => {
    each.lastLogin = at === 0 && index % 2 ? null : ago((120 + at * 95) * DAY)
  })
  return logins
}

// The users in one database. Restoring databases can't be read, so they
// have none.
export function buildUsers({
  database,
  app,
  appName,
  owner,
  logins,
  index,
  orphans,
  isMain,
}: {
  database: string
  app: string
  appName: string
  owner: string
  logins: Login[]
  index: number
  orphans: number
  // The application's main database, which most people use.
  isMain: boolean
}): DatabaseUser[] {
  const group = appName.replace(/\s/g, "")
  const hasLogin = (name: string) => logins.some((login) => login.name === name)
  const user = (
    name: string,
    type: UserType,
    roles: string[],
    permissions: string[] = []
  ): DatabaseUser => ({
    name,
    login: name,
    type,
    roles,
    permissions,
    orphaned: false,
    disabled: false,
  })

  const users: DatabaseUser[] = [
    {
      ...user("dbo", owner === "sa" ? "SQL user" : "Windows user", [
        "db_owner",
      ]),
      login: owner,
    },
    {
      ...user("guest", "SQL user", []),
      login: null,
      // Left on in one database in 23, which the checks flag.
      disabled: !(isMain && index % 23 === 11),
    },
  ]
  const add = (
    name: string,
    type: UserType,
    roles: string[],
    permissions: string[] = []
  ) => {
    if (hasLogin(name)) users.push(user(name, type, roles, permissions))
  }

  // Users whose login was dropped, such as a vendor who left.
  const leftovers: [string, UserType][] = [
    ["old_vendor", "SQL user"],
    ["CORP\\former.contractor", "Windows user"],
    ["test_user", "SQL user"],
  ]
  for (const [name, type] of leftovers.slice(0, orphans))
    users.push({
      ...user(name, type, ["db_datareader"]),
      login: null,
      orphaned: true,
    })

  if (database.startsWith("ReportServer")) {
    const service = logins.find(({ name }) => name.includes("svc-ssrs"))
    if (service)
      users.push(user(service.name, "Windows user", ["RSExecRole", "db_owner"]))
    add("CORP\\svc-dome$", "Windows user", [], ["VIEW DATABASE STATE"])
    return users
  }

  add(
    `app_${app}`,
    "SQL user",
    ["db_datareader", "db_datawriter"],
    ["EXECUTE on schema dbo"]
  )
  add(`CORP\\${group}-Readers`, "Windows group", ["db_datareader"])
  add("CORP\\svc-dome$", "Windows user", [], ["VIEW DATABASE STATE"])
  if (isMain) {
    add(`report_${app}`, "SQL user", ["db_datareader"])
    add(`etl_${app}`, "SQL user", [
      "db_datareader",
      "db_datawriter",
      "db_ddladmin",
    ])
    add(
      `vendor_${app}`,
      "SQL user",
      ["db_datareader"],
      ["SELECT on schema sales"]
    )
    add(
      `CORP\\${group}-Support`,
      "Windows group",
      ["db_datareader"],
      ["VIEW DEFINITION"]
    )
    // Now and then someone is made db_owner directly, which the checks flag.
    const person = logins.find(
      ({ type, serverRoles, name }) =>
        type === "Windows user" &&
        serverRoles.length === 0 &&
        staff.includes(name)
    )
    if (person)
      users.push(
        user(
          person.name,
          "Windows user",
          index % 7 === 3 ? ["db_owner"] : ["db_datareader"]
        )
      )
  }
  return users
}
