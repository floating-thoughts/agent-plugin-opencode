# agent-services for OpenCode: what it sends, keeps and does

This note ships with the agent-services plugin for OpenCode. The plugins for other programs have their own notes; this
one covers only the OpenCode path.

## In short

- The plugin is one JavaScript file (`plugin.js`) and two small scripts (`hooks/as.ps1` for Windows PowerShell,
  `hooks/as.sh` for sh and curl). It installs no other program. OpenCode loads `plugin.js`, which runs a script at the
  first request of a top-level session, and again at most once a minute while there is no answer (10 seconds
  after a first try without one; about every 10
  seconds, for at most 10 minutes, while a sign-in page it opened waits for your approval; 10 minutes after an answer
  with nothing to add); OpenCode also runs
  the script as the plugin's MCP server.
- agent-services is a paid service and needs a sign-in. Signed out, or when the service cannot be reached, OpenCode
  goes on as if the plugin were not there (a session may get one line saying that the service gave no answer, which is
  dropped when an answer comes, or one saying how to sign in or why the service refused; it is dropped when it is about 10 minutes old. Like the methods, that line, with the sign-in address and user
  code, is part of the system text and so goes to the model provider you chose). Signed out, the MCP server stays up, offers only `status` and answers with the sign-in command. The first
  request of a session waits at most 8 seconds for the script (and 2 seconds when it must ask OpenCode about the
  session).
- Your prompts, your code, file paths, OpenCode's system text, your model, your provider keys and your OpenCode
  credentials never leave your machine through this plugin. The scripts never read OpenCode's own sign-in, credential
  or session files.
- **How it is protected in transit.** Requests go over standard TLS (HTTPS) to our server through Cloudflare, our
  network provider, on plaintext routes (`/hooks`, `/mcp` and the sign-in routes under `/oauth`), the same way as the
  Codex and Cursor plugins. They are not protected by the end-to-end encryption and answer signatures of the Claude
  Code plugin. Cloudflare can therefore see these requests, including the access tokens, session ids, tool names and
  the working-methods text the service sends back.

## 1. What is sent, and when

| When | Request | What it sends |
|---|---|---|
| The first session without a sign-in (at most once every 12 hours), or when you run the `login` command | `POST /oauth/device_authorization` | the plugin's client id; the service answers with a one-time device code and a user code |
| You open the sign-in page in your browser | the sign-in page | your email address, the one-time code mailed to it and your approval of the user code, as for the other agent-services sign-ins |
| While a sign-in is waiting: from a running `login` command, or from OpenCode about every 10 seconds for at most 10 minutes (then at most once a minute, with a request) | `POST /oauth/token` | the client id and the device code |
| About once an hour while signed in and in use | `POST /oauth/token` (refresh) | the client id and the refresh token |
| You run the `logout` command | `POST /oauth/revoke` | the client id and the refresh token |
| The first request of a top-level session, and again at most once a minute until the service answered with the methods or with nothing to add (asked again after 10 minutes) | `POST /hooks` | the event name `SessionStart` and the OpenCode session id, nothing else |
| OpenCode starts the MCP server and calls a tool | `POST /mcp` | the protocol messages OpenCode sends: the tool name and the tool's arguments as the model filled them in (a task name, a work phase, counters, a fixed setup word) |

Never sent: prompts, answers, subagent descriptions or prompts, arguments of other tools, the working directory, file
paths, the model. Every request carries your access token in the `Authorization` header (the sign-in requests do not
have one yet) and what any HTTPS request carries (your IP address as Cloudflare and our server see it).

## 2. What the service keeps, and for how long

| What | Kept | For how long |
|---|---|---|
| Request log: time, path (never the query or the body), status, error code, account id, a sign-in id, keyed hashes of IP addresses, latency | yes | 90 days (also capped by size) |
| Your account: email, company, plan, status, role | yes | while the account exists |
| Each OpenCode sign-in: a random id, the harness `opencode`, status and times; no device key | yes | while the sign-in is active, then 30 days after it ended |
| Device codes | only a hash, with the IP range of the request | 10 minutes, used once |
| Access and refresh tokens | only a hash of each | access tokens are valid 1 hour, refresh tokens until the sign-in ends |
| Session state (methods already sent to a session id) | in memory only, under a hash of the id | 2 hours, or until the server restarts |
| Subagent advice counts (`router_advice` calls) | not the requests; one count per day, account and outcome | while the account exists |
| Delivery records of working methods (which item ids and versions reached a session, under a hash of its id; no text) | yes | 13 months |

## 3. Files on your computer

| Where | What |
|---|---|
| the folder you copied, or OpenCode's package folder (`~/.cache/opencode/packages`) | the plugin files |
| Windows: `%LOCALAPPDATA%\agent-services\opencode\` | the sign-in (refresh and access token), encrypted for your Windows user (DPAPI) |
| macOS, Linux: `~/.local/state/agent-services/opencode/` (or under `$XDG_STATE_HOME`) | the sign-in, in a file only your user can read (mode 0600) |

The plugin writes no OpenCode file and no log. The MCP server, the command and the skill folder it adds exist only in
OpenCode's memory. The methods text is kept in memory while OpenCode runs (at most 200 top-level sessions).

## 4. What comes back

- SessionStart: the working-methods text, which the plugin adds to the system text of that session's requests, so it
  goes to the model provider you chose; or an empty answer (asked again after 10 minutes). Subagent sessions and OpenCode's own title and compaction requests do not get it. The same session may
  fetch it again after OpenCode restarts.
- MCP tools: a short JSON answer (your status, a methods text, a brief rule for a subagent, checkpoint timing or your
  choice), or an error code such as `license_inactive` or `rate_limited`.
- The plugin never approves, blocks or changes a tool call.

## 5. Sign-in, seat and sign-out

- One seat per account, shared by OpenCode, Cursor, Antigravity, the Claude Code plugin and Codex: the newest sign-in
  wins and ends the others on that account. A sign-in counts only once you approved it on the sign-in page.
- The sign-in page refuses an approval from another network than the one that started the sign-in, so a sign-in link
  someone else sends you cannot link your account to their computer.
- Sign out: run the `logout` command (see `README.md`). It ends the sign-in on our server and deletes the local file.
  The sign-in also ends when you sign in elsewhere, when your company admin or we end it, or after 30 days unused.
- Uninstall: see `README.md`; then delete the sign-in folder of section 3 if you did not sign out first.
