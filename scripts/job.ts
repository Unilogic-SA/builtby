/** Runs one scheduled job on the local site: npm run job <name> */
const QUARTER = 15 * 60_000
const halfHour = Math.floor(Date.now() / (2 * QUARTER)) * 2 * QUARTER

// Must match the schedules in cloudflare.config.ts. The quarter-hourly one
// takes turns between checks and email (see app/server/cron.server.ts).
const JOBS: Record<string, { cron: string; time: number }> = {
  checks: { cron: "*/15 * * * *", time: halfHour },
  email: { cron: "*/15 * * * *", time: halfHour + QUARTER },
  awards: { cron: "5 22 * * SUN", time: Date.now() },
  weekly: { cron: "0 5 * * MON", time: Date.now() },
}

const name = process.argv[2] ?? ""
const job = JOBS[name]
if (!job) {
  console.error(`Choose a job: ${Object.keys(JOBS).join(", ")}`)
  process.exit(1)
}

const url = new URL("http://localhost:5173/cdn-cgi/local/scheduled")
url.searchParams.set("cron", job.cron)
url.searchParams.set("time", String(job.time))
try {
  const response = await fetch(url)
  console.log(
    response.ok
      ? `Ran ${name}. The site's terminal shows what it did.`
      : `${name} failed. The site's terminal shows why.`
  )
  if (!response.ok) process.exitCode = 1
} catch {
  console.error("Start the site first: npm run dev")
  process.exitCode = 1
}

export {}
