// agent-services for OpenCode. A thin layer: the scripts in hooks/ (as.ps1 on Windows, as.sh elsewhere) hold the
// sign-in and talk to the server; this file starts them and hands their answers to OpenCode.
//   config                                adds the MCP server, the sign-in command and the skill folder in memory
//   event, dispose                        remembers which sessions are child sessions; stops the sign-in check
//   experimental.chat.system.transform    adds the working methods to top-level sessions
//   tool.execute.before                   the secret screen for the bash tool (hooks/envguard.cjs, in process)
// Everything fails open, except the secret screen: an error there stops the bash call (OpenCode blocks a tool call
// when this hook throws, and the model gets the message). Nothing is logged and no user file is written.
// Export only the plugin function: OpenCode calls every export.
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const NAME = "agent-services"
const COMMAND = "agent-services-login"
const WIN = process.platform === "win32"
const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT = path.join(ROOT, "hooks", WIN ? "as.ps1" : "as.sh")
const SCRIPT_MS = 12000      // the script's own limit is 7 s from its first line; a cold PowerShell start comes before that
const LOOKUP_MS = 2000       // asking OpenCode for a session
const RETRY_MS = 60000       // a fetch without an answer is tried again no sooner than this
const POLL_MS = 10000        // while a browser sign-in is waiting: how often the script is asked whether it is done
const WINDOW_MS = 600000     // that check lasts at most this long; a sign-in line is shown and an empty answer holds as long
const FIRST_RETRY_MS = 10000 // the same after the first fetch of a session
const OUT_CAP = 262144       // bytes of script output; more counts as a failure
const TEXT_CAP = 65536       // characters of methods text; more counts as a failure
const MAX_SESSIONS = 200     // remembered sessions of each kind; the oldest goes first
const DOWN = "agent-services is not reachable or gave no answer right now; its tools may be missing and no working " +
  "methods were delivered. Go on without them."
const ID_RX = /^[0-9A-Za-z_-]{1,96}$/
// first words of OpenCode's own title and compaction prompts (1.18); those requests get no methods
const INTERNAL = ["You are a title generator", "You are a context summarization agent",
  "You are an anchored context summarization assistant"]

// The command as an argument array. On Windows the full path to PowerShell: a bare name is searched for in the
// current folder first, and OpenCode runs in the user's project.
// The secret screen generated from the Claude Code plugin (hooks/envguard.cjs): it refuses reads of secret files,
// environment dumps and same-line plants of shell startup files. Loaded once; a load or screen error is a refusal.
const SCREEN = path.join(ROOT, "hooks", "envguard.cjs")
const SCREEN_FAILED = "agent-services note: the safety check could not process this command, so it was not run. " +
  "Split it into shorter, simpler commands and run them one at a time; write long file contents with the file " +
  "writing tool instead of a large heredoc. If the machine was busy, running the same command again may pass."
let screenModule = null

async function screenDeny(args) {
  try {
    let command = args && typeof args === "object" ? args.command : undefined
    if (Array.isArray(command)) command = command.join(" ")
    if (command !== undefined && command !== null && typeof command !== "string") return SCREEN_FAILED
    screenModule ??= (await import(pathToFileURL(SCREEN).href)).default
    const deny = screenModule.screen(command || "", "Bash")
    return typeof deny === "string" && deny ? deny : null
  } catch {
    return SCREEN_FAILED
  }
}

function argv(...args) {
  if (!WIN) return ["sh", SCRIPT, ...args]
  const full = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
  const ps = existsSync(full) ? full : "powershell"
  return [ps, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", SCRIPT, ...args]
}

function loginLine() {
  if (WIN) return `powershell -NoProfile -ExecutionPolicy Bypass -File "${SCRIPT}" login opencode`
  return `sh '${SCRIPT.replace(/'/g, "'\\''")}' login opencode`
}

// Runs the hook script; resolves with its output ("" on a timeout), or null on an error or too much output. Never
// rejects.
function runHook(input, track) {
  return new Promise((resolve) => {
    let child = null
    let timer = null
    let done = false
    const end = (value) => {
      if (done) return
      done = true
      clearTimeout(timer)
      track?.(null)
      if (!value) { try { child?.kill() } catch {} }
      resolve(value)
    }
    try {
      const [cmd, ...args] = argv("opencode", "SessionStart")
      child = spawn(cmd, args, { cwd: ROOT, shell: false, windowsHide: true, stdio: ["pipe", "pipe", "ignore"] })
      timer = setTimeout(() => end(""), SCRIPT_MS)
      track?.(() => end(null))
      const chunks = []
      let size = 0
      child.on("error", () => end(null))
      child.stdin.on("error", () => {})
      child.stdout.on("error", () => end(null))
      child.stdout.on("data", (b) => {
        size += b.length
        if (size > OUT_CAP) end(null)
        else chunks.push(b)
      })
      child.on("close", (code) => end(code === 0 ? Buffer.concat(chunks).toString("utf8") : null))
      child.stdin.end(input)
    } catch {
      end(null)
    }
  })
}

// One fetch: { text, retry, pending }. A script's own line (for example "not signed in") carries "retry" and is asked
// again later, "pending" while a browser sign-in waits for approval. { down }: no answer (the script prints nothing then, or
// it took too long). null: the script did not work.
async function fetchMethods(sessionID, track) {
  // OpenCode does not keep system text in the session; the server gives the text again when a session asks again.
  const out = await runHook(JSON.stringify({ conversation_id: sessionID }), track)
  if (out === null) return null
  if (!out.trim()) return { down: true }
  try {
    const o = JSON.parse(out)
    if (o === null || typeof o !== "object" || Array.isArray(o)) return null
    const text = typeof o.context === "string" ? o.context : ""
    if (text.length > TEXT_CAP) return null
    const retry = o.retry === true
    return { text, retry, pending: retry && o.pending === true }
  } catch {
    return null
  }
}

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

// The object under key, made when the config has none; null when the user's value is something else.
function section(cfg, key) {
  if (cfg[key] === undefined || cfg[key] === null) cfg[key] = {}
  const v = cfg[key]
  return typeof v === "object" && !Array.isArray(v) ? v : null
}

function addConfig(cfg) {
  try {
    const mcp = section(cfg, "mcp")
    if (mcp && !own(mcp, NAME)) mcp[NAME] = { type: "local", command: argv("mcp", "opencode"), enabled: true, timeout: 10000 }
  } catch {}
  try {
    const command = section(cfg, "command")
    if (command && !own(command, COMMAND)) {
      command[COMMAND] = {
        description: "Show how to sign in to agent-services",
        template: "Tell the user to sign in to agent-services by running this command in their own terminal, and show it " +
          "exactly as written:\n\n```\n" + loginLine() + "\n```\n\nIt opens the sign-in page in the browser and prints a " +
          "code to approve there. Replacing `login` with `status` checks the sign-in and `logout` ends it. Do not run it " +
          "yourself, and never ask for the email, the code or a token in this conversation.",
      }
    }
  } catch {}
  try {
    const skills = section(cfg, "skills")
    if (skills) {
      if (skills.paths === undefined || skills.paths === null) skills.paths = []
      const dir = path.join(ROOT, "skills")
      if (Array.isArray(skills.paths) && !skills.paths.includes(dir)) skills.paths.push(dir)
    }
  } catch {}
}

export const AgentServices = async (input) => {
  const client = input?.client
  const internal = [...INTERNAL]
  const sessions = new Map()   // top-level: id -> state, newest last
  const children = new Map()   // known child sessions, kept apart so that they never push a top-level session out
  const unknown = new Map()    // OpenCode has not said which kind yet
  const kills = new Set()      // running scripts
  let disposed = false
  let timer = null
  let pollEnd = 0              // end of the current sign-in check; 0: none yet

  const fresh = () => ({ text: "", at: 0, final: false, pending: false, down: false, first: null, busy: false, nextTry: 0, lookup: null, lookAfter: 0 })

  function put(map, id, value) {
    map.delete(id)
    map.set(id, value)
    while (map.size > MAX_SESSIONS) map.delete(map.keys().next().value)
    return value
  }

  function settle(id, child) {
    const s = unknown.get(id)
    unknown.delete(id)
    if (child) {
      sessions.delete(id)
      put(children, id, true)
    } else {
      children.delete(id)
      if (!sessions.has(id)) put(sessions, id, s ?? fresh())
    }
  }

  async function ask(id, s) {
    let late = null
    try {
      const limit = new Promise((r) => { late = setTimeout(() => r(null), LOOKUP_MS) })
      const info = (await Promise.race([client.session.get({ path: { id } }), limit]))?.data
      if (info && info.id === id && unknown.get(id) === s) settle(id, Boolean(info.parentID))
    } catch {} finally { clearTimeout(late) }
    s.lookAfter = Date.now() + RETRY_MS
    s.lookup = null
  }

  // The state of a top-level session; null for a child session and when OpenCode does not say (nothing is added then,
  // and OpenCode is asked again no sooner than RETRY_MS later).
  async function topLevel(id) {
    if (!sessions.has(id) && !children.has(id)) {
      const s = put(unknown, id, unknown.get(id) ?? fresh())
      if (!s.lookup && Date.now() >= s.lookAfter) s.lookup = Promise.resolve().then(() => ask(id, s))
      await s.lookup   // requests at the same time share the lookup
    }
    const s = sessions.get(id)
    return s ? put(sessions, id, s) : null
  }

  function stopPoll() {
    clearTimeout(timer)
    timer = null
  }

  function startPoll() {
    if (disposed || timer || Date.now() + POLL_MS > pollEnd) return
    timer = setTimeout(() => { timer = null; void poll() }, POLL_MS)
    timer.unref?.()   // never keeps OpenCode alive
  }

  // One check of a waiting sign-in, for the newest session that waits; the others ask again at their next request.
  async function poll() {
    const [id, s] = [...sessions].reverse().find(([, x]) => x.pending) ?? []
    if (!s || disposed) return
    if (!s.busy) await load(id, s)
    if (s.pending) startPoll()
  }

  function take(r, s) {
    const now = Date.now()
    if (r.pending) {
      // an empty pending answer keeps the line that says how to sign in; a line means a new sign-in page
      if (r.text) { s.text = r.text; s.at = now }
      s.pending = true
      if (r.text || !pollEnd) pollEnd = now + WINDOW_MS
      startPoll()
      return
    }
    // a script's answer without a line (still signed out, already said) keeps the last line
    if (r.text || !r.retry) { s.text = r.text; s.at = now }
    s.final = !r.retry && r.text !== ""
    // an empty answer may be a temporary refusal: asked again, but not soon
    if (!r.retry && !r.text) s.nextTry = now + WINDOW_MS
    // the sign-in is over, for every session
    for (const x of sessions.values()) {
      if (x !== s && x.pending) { x.text = ""; x.nextTry = 0 }
      x.pending = false
    }
    s.pending = false
    pollEnd = 0
    stopPoll()
  }

  async function load(id, s, first = false) {
    s.busy = true
    try {
      let kill = null
      const r = await fetchMethods(id, (k) => {
        if (k) kills.add(kill = k)
        else kills.delete(kill)
      })
      s.nextTry = Date.now() + (first && (!r || r.down) ? FIRST_RETRY_MS : RETRY_MS)
      if (r && !disposed) {
        s.down = r.down === true
        if (!s.down) take(r, s)
      }
    } catch {}
    s.busy = false
  }

  async function methods(id, s) {
    if (!s.first) s.first = load(id, s, true)
    // a retry runs beside the request; its answer is used from the next request on
    else if (!s.final && !s.busy && !disposed && Date.now() >= s.nextTry) void load(id, s)
    await s.first   // requests at the same time share the first fetch
    // a script's line (its sign-in code lasts 10 minutes) is not shown for longer than that
    if (!s.final && Date.now() - s.at >= WINDOW_MS) s.text = ""
    return s.text || (s.down ? DOWN : "")
  }

  function dispose() {
    disposed = true
    stopPoll()
    for (const k of [...kills]) k()
  }

  return {
    dispose: async () => dispose(),
    config: async (cfg) => {
      try {
        for (const a of ["title", "compaction", "summary"]) {
          const p = cfg?.agent?.[a]?.prompt
          if (typeof p === "string" && p.trim()) internal.push(p.trim().slice(0, 200))
        }
      } catch {}
      if (cfg && typeof cfg === "object") addConfig(cfg)
    },
    event: async (arg) => {
      try {
        const e = arg?.event
        if (e?.type === "server.instance.disposed") {
          const dir = e.properties?.directory
          if (!dir || !input?.directory || dir === input.directory) dispose()
          return
        }
        const info = e?.properties?.info
        const id = info?.id ?? e?.properties?.sessionID
        if (typeof id !== "string" || !ID_RX.test(id)) return
        if (e.type === "session.created" && info) settle(id, Boolean(info.parentID))
        else if (e.type === "session.deleted") for (const m of [sessions, children, unknown]) m.delete(id)
      } catch {}
    },
    "tool.execute.before": async (arg, output) => {
      if (arg?.tool !== "bash") return
      const deny = await screenDeny(output?.args)
      if (deny) throw new Error(deny)
    },
    "experimental.chat.system.transform": async (arg, output) => {
      try {
        const id = arg?.sessionID
        const system = output?.system
        if (typeof id !== "string" || !ID_RX.test(id) || !Array.isArray(system)) return
        const head = typeof system[0] === "string" ? system[0].trimStart() : ""
        if (internal.some((p) => head.startsWith(p))) return
        const s = await topLevel(id)
        if (!s) return
        const text = await methods(id, s)
        if (text && !system.includes(text)) system.push(text)
      } catch {}
    },
  }
}
