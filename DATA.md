# agent-services for OpenCode: what it sends, keeps and does

Type `/agent-services info data` (short) or `/agent-services info data full` (all of it) in OpenCode to see this note,
`/agent-services info hooks` to see the hooks, and `/agent-services info log` to see the request log on this computer: each
request as sent, with the codes, tokens and your sign-in address blanked, and its answer (the last few seconds can be missing).

## In short

- The plugin runs on your computer, inside OpenCode's own process, with one part for each conversation (its subagents share it).
  OpenCode gives it every prompt, tool call and tool result through its hooks; it reads them there. OpenCode runs the hooks of
  a plugin in its list and asks you nothing first. A second, small part draws the menu, the dialogs, a line and a panel in the
  terminal.
- agent-services is a paid service and needs a sign-in. Signed out, the plugin sends nothing to it (except a sign-in
  you start); the check of your own MCP servers still runs (section 1). The guard against printed secrets, the backups before
  deletes, the override and undo then still work; everything else is off.
- Signed in, it sends small, fixed-format requests: counts, flags, ids, hashes, model names, the first word of a subagent's
  description and the names of common developer programs that commands run; never your prompts, code, file
  contents, paths or tool output. There are two exceptions: the owner's goal push (section 1) and, only after you joined
  your company's brain here, lessons, decisions and ledger entries. Those go encrypted: people of your company can read
  them, our service cannot (section 7). The service answers and then discards requests, apart from the records in
  sections 2 and 7.
- Signed in, it can also ask a small model of yours a short question about the conversation, at your own model provider
  (section 1, "Your small model"). You can turn that off.
- To protect the service, it logs access and usage (IP address, account id, device id, timestamps and usage events)
  to detect misuse, extraction of content and reverse engineering, and keeps that log for up to 24 months (section 2).
- OpenCode, Antigravity, Codex and Claude Code on one computer share one seat and one device id; each keeps its own sign-in.
- How the service makes its advice is a business secret; its answers come back in a fixed format (section 5), each
  copied into the request log here.

## 1. What is sent, and when

Every request goes to one fixed address built into the plugin, sealed end to end (X25519 and AES-256-GCM) inside the TLS
connection; every answer must carry the service's Ed25519 signature or it is not used. The network edge in front of the
service sees your IP address, the time and the size of each request, not its content. The plugin calls no other address,
except GitHub for the version check and your own MCP servers for the MCP server check; and OpenCode asks your model provider
when the plugin asks your small model (all below).
This note does not cover what OpenCode itself sends to its model: the notes the plugin adds to a conversation become part of it.

**Every signed request** carries your account id, this computer's device id (`dev_` and 16 random hex digits), a time stamp,
a random nonce and a device signature.

**Signing in** (`/agent-services login`, in a dialog): your email address; then the one-time code, a hash of a
new random token, the device's public key, the device id, the harness (`opencode`) and the terms version you accepted. When many
sign-ins were started from your network or overall, a browser check comes first; its token is sent with your email address
again. The model sees neither the address nor the code, unless you type them in the chat. A dialog
in the terminal encrypts what you type for the plugin, because other plugins can read OpenCode's events.

**Automatically, while signed in:**

| When | What is sent |
|---|---|
| Session start, and when the sign-in check is due | the plugin and contract versions |
| 7 days before sign-in expiry | a hash of the next token |
| Once per signed-in session | the update channel (stable or beta) and a support-address flag, to fetch the local engines' rule tables |
| Each subagent start (none at `routing off`) | the first word of its description (at most 32 characters; the rest is never sent), its length, the subagent type, the requested model and effort, the harness, the dispatch number, a hashed project id (an HMAC of the project folder with a key kept only here), a random per-session id, the main session's model id, the names of the models your OpenCode has from the same provider (and, at a provider that sells the models of several makers, the same maker), at most 200, whether your latest message asked for a review or, at `routing strict`, contains the word override (decided here; the message is never sent); the models and efforts you allowed; whether every plan step is checked done, and how often the same failure came back, as a flag and a count |
| After each turn of the main conversation | counters only: context use, turns, tool calls, finished plan steps, commits, minutes, the per-session id; except at methods level `off`, also that turn's non-zero counts (reads, searches, web calls, the longest read run, the largest result sizes, refused calls, repeats of one failure, subagents started, the longest call in seconds). No tool name, input, output, path or text |
| The first shell call with a given command, once per command and session (not at methods level `off`) | the per-session id and the program's name, only if it is on the plugin's public list of common developer commands |
| The first prompt of a session, after a compaction, and when the work phase changes | the per-session id, the role `opencode`, the work phase, the version pinned and the channel, to fetch the working methods; the key of the toolbox index |
| A `toolbox` or `lesson_lookup` tool call | the per-session id, the pack key or phase and, for some, a topic or event name and the pack version |
| A file change, or a prompt, when these facts changed this session | about the project's `agent-state.md` only: whether it exists, says `phase: running` and has a goal, its number of plan steps, and the methods level; never its text or path |
| At most once each per session: when a session is resumed, when a plan starts or gets a new step, and when the work has a user interface | the per-session id, the role, the work phase and the event's name: `resume`, `module_start` or `ui` (noticed on this computer; no text, path or file name) |
| Session start, and once a day, only after you chose to upload | the daily usage summary (below), one per day not yet uploaded |
| When you change the upload choice, and once before an unconfirmed upload | your choice as a consent record: purpose `usage_upload`, yes or no |
| Goal push (owner only) | the session id (not on status); start adds the project path, goal and done criteria, acknowledgment the claim id, progress its text and evidence, stop its typed flag |

The **daily usage summary** holds: the day and the plugin version; per model, token counts and cost (models whose price the
plugin does not know carry no cost); per task type (a word from a fixed list), model and hashed project, a count; session counts; the savings
figures; the tokens the plugin itself added; and the day's time figures. It holds no prompt text, file contents, file paths
or session ids; `/agent-services sharing preview` shows one upload exactly.

**Only when you ask for it:** the weekly-email and company-email switches, and for a company admin `members`,
`members add` and `members remove` (the member's email address).

**Not our service:** once a day, and when you ask for `/agent-services update`, `git ls-remote` reads the version tags of the
plugin's public repository on GitHub; it sends nothing about you. The plugin names a newer version, and you install it with the
`opencode plugin` command it shows, which makes OpenCode fetch it from the same host. Only if you typed `/agent-services update auto on`
does the plugin run that command itself, at most once a day; it then changes its own entries in OpenCode's global `opencode.json` and
`tui.json`, and tells you. `/agent-services update auto off` ends that.
Mail (sign-in codes, weekly emails) goes through an email delivery service.

**Your own MCP servers (the MCP server check):** about 20 seconds after a conversation starts, in the background and also while
signed out, the plugin asks OpenCode which of the MCP servers in your OpenCode config failed to connect, and looks only at those: it sends a
remote one a single MCP `initialize` request at its configured URL, with the headers you configured for it (at most 10 seconds), and starts
a local one for at most 5 seconds with one `initialize` request. `opencode run` does not do this. When you ask for
`/agent-services mcp check` it checks all of them in the same way. Nothing of this goes to our service; the note the model gets
about a server that does not answer has header and environment values masked.

**Your small model:** when a checkpoint is due, the plugin can ask a small model at the end of a turn whether the moment is a good one. OpenCode sends
that request to the provider of your `small_model`; when you have set none, to the provider this conversation uses. It holds a short tail of the
conversation: your last few prompts and the answers to them as text, and each tool call as its name with a short, trimmed line. It runs in
a session of its own that the plugin deletes afterwards, and costs what such a request costs. `/agent-services checkpoint judge off`
turns it off. Our service gets nothing of it.

## 2. What the service keeps, and for how long

| What | Kept | For how long |
|---|---|---|
| Request log: time, route, status, error code, account id, device id, a token hash prefix, keyed hashes of IP addresses, the rate limit hit (IP addresses taken out), whether the request was sealed, latency | yes | 90 days (at most about 20 MiB plus one older copy) |
| Mail log: time, kind of mail, the recipient's address masked, whether it was sent | yes | 90 days (about 5 MiB plus one older copy) |
| Your account: email, company, plan, status, role | yes | while the account exists; a deleted account is signed out at once and erased 7 days later (the access and usage log below runs out on its own schedule) |
| Account links (sha256 of an earlier account id merged into yours, time, reason) | yes | while the account exists |
| Each sign-in: device id and public key, harness (`opencode`), a token check value, plugin version, times | yes | while active, then 30 days |
| Sign-in code | a check value and the code encrypted with a server key | until used or replaced by the next code request |
| Sign-in IP addresses and lockout counts | keyed hashes only | from 1 hour to 30 days after use, deleted at the next sign-in activity after that (lockouts: 24 hours after the last count) |
| Anti-abuse records: failed signed requests and lockouts, per IP address (not hashed) and per account | yes | about 10 to 15 minutes |
| Daily usage summaries | as sent, one set per computer (a keyed hash of its install id) | 395 days; dropped after an account uploads nothing for 30 days |
| Subagent, checkpoint and run-limit requests | not kept; one count per day, account, route and outcome | while the account exists |
| Each sign-in of plugin version 0.1: a random id, the harness `opencode`, status and times | yes | while the sign-in is active, then 30 days after it ended; it ends after 30 days unused, or at once when you sign in with this version and your account has no seat left |
| Goal push timer | project path, goal, criteria, schedule, state, latest progress and evidence, pending claim, a hash of the starting session id | one row per owner account until replaced or erased |
| Served content delivered (working methods, rule tables, toolbox packs, kits): part of the access and usage log | account id, per-session id, role, device id, phase or pack key, item versions and ids, when; no text from you | 24 months after the delivery, also after the account is deleted |
| Weekly-email setting and sends; your methods channel | yes | while the account exists |
| Consent records (weekly email, company summary, savings record, terms, privacy policy, business-use and 18+ declaration) | yes, with your account id, never your email | current answer while the account exists; older answers 3 years; after an erase kept under a random id |
| Audit log of administrative actions (random ids, no email or IP address), chained by hashes | yes | 3 years |
| Audit and alert records (sign-ins, sign-outs, rotations, setting changes, limits hit; a masked email at most; IP addresses and email hashes are taken out of alerts before they are stored) | yes | audit 13 months, alerts 90 days |
| Backups of the database (everything above except the logs) | encrypted daily copies on and off the server (once the operator has set up the backup key) | 14 days on it, about 30 days off it |

**Access and usage log.** To protect the service, we log access and usage: IP address (keyed hash; in clear only in
the anti-abuse records), account id, device id, timestamps and usage events (such as which served content was
delivered). It is the request log, the anti-abuse records and the served-content record above. We use it only to keep
the service secure, detect and investigate misuse (scraping, account sharing, bulk extraction of content,
circumventing limits or technical measures, reverse engineering) and enforce the terms. Each part is kept as its row
says, at most 24 months, also after an account is deleted. A person, never an automated decision, decides any
suspension for suspected misuse.

## 3. What a company admin sees about you

Your company's view is set by our operator: **totals only** (the company's weekly savings estimate, seats, settings,
and its totals of sessions, helper agent runs and AI usage at list prices; nothing per member) or **each member**
(also each member's email address, device count and weekly savings estimate, never ranked). The admin never sees
your token counts, costs, task types, project ids, times of use, IP addresses, prompts or code. The plugin tells you
which view applies and when it changes; the setup tool's `company view` shows your own row exactly as the admin's board does.

`agent-services company` and `members` are for the company admin only (the company board, the email switch, the member list); anyone else gets one line saying so, after one sign-in check that asks the service for the role. The admin can add a member by email address within the paid seats and remove one (signed out everywhere; the account and its figures stay). The company can pause agent-services and set the savings record on or off for everyone; set on, nothing of yours is uploaded until you answer the upload question.

What you type after `/agent-services`, and what you pick in its menu, is answered to you alone: the model gets neither the
words nor the answer. In the terminal's menu the answer is shown and not kept; typed with its words, the command leaves its answer in the
conversation, marked so that OpenCode does not send it to the model. When you ask the model in words instead, it runs the plugin's tools and
reads their answers: the company board and the member list, the company brain's members and waiting devices with their safety codes, and
the ledger's status and check. They are then in the conversation and go to your model provider like the rest of it. The plugin
shortens email addresses in the answers of its setup tools and in what it shows through OpenCode. It never asks for a recovery key or a part of
it in OpenCode: a company brain is set up in Claude Code or in the browser, and only joined here.

## 4. What stays on this computer

None of this is sent, except as listed in sections 1 and 7.

| Where | What |
|---|---|
| `~/.agent-services/opencode/store/` | the sign-in in plain text (token, next token during a rotation, device key; any program running as you can read it), account id and plan; after a wrong sign-in code, your email address and the time, until you are signed in; your choices and switches; the last copy of the two served reliability tables (deleted at sign-out); the key for the project hash; counters and cached savings figures; session ids and times; the last 20 sign-outs |
| `~/.agent-services/services/device.json` | this computer's device id, shared with the plugins of the other tools (not a sign-in on its own) |
| `~/.agent-services/opencode/services/` | `outbox/<day>-<session>.jsonl`, the request log: each request as sent (codes, tokens and email addresses of a sign-in or a member blanked) and its answer, 90 days; small state files, among them per-day usage figures |
| `~/.agent-services/opencode/methods/methods.md`, the `methods.*.md` files beside that folder (the approved, the changed and earlier texts), and one marked line in `~/.config/opencode/AGENTS.md` that points to the first | only at `methods on` |
| `~/.agent-services/opencode/kits/<key>/<version>/` | the files of a toolbox pack, saved only when the model calls `toolbox` with `files` true, each checked against its SHA-256. The plugin never runs them |
| `~/.agent-services/backups/` | shared with the plugins of the other tools, also while signed out: a copy of what a shell command is about to delete or overwrite, with its path, time, size and file count in `index.json`. On another Windows drive the copy can go in `<drive>:/.agent-services-backups/`. Copies of unchanged git-tracked files expire after 5 days; other copies stay until removed with the undo tool. A path over 1 GB, and a copy that is not finished in about 8 seconds, makes the plugin refuse the command once; sent again unchanged within ten minutes, it runs without a copy. Only an overwrite of 1 MB or less runs at once, with a note that no copy was made |
| `~/.agent-services/opencode/agent-reports/<session>/` | the whole text of a subagent's report that was too long for the conversation, with secrets in a known format masked |
| `~/.agent-services/opencode/savings.html` | the savings page: savings, counts, plan and service state, no text of your work. Written and opened only when you ask (`/agent-services sharing page`); it loads nothing from the network. Writing it can fetch your current savings figures from the service. `/agent-services sharing page off` or `remove` deletes it |
| `.agent/` in a project | the plugin's records: tasks, background jobs, test runs, refusals (hashed, without the command), `handover.md` (rewritten at every turn end and before a compaction), `lessons.md`, `pending.md`, reports and delivery drafts |
| `agent-state.md` and the decisions file in a project | the plan and the decisions, read; written only by the `task_state` tool |
| `refs/agent-services/snap/<id>` in a project's git repository | snapshots of the working tree, labelled by the prompt's first 60 characters with secrets masked; the newest 50 are kept; a normal push does not send them |
| a named pipe, or a socket in the temporary folder, named after the session id | while a conversation is open: it tells the plugin's other conversations that this one still runs; no network |
| `~/.agent-services/opencode/errors.log` | errors of the plugin itself, one line each: the time, the hook, the session id, the kind of error and the places in the plugin's own files; never its message, a command, a file or a prompt. It stops at 1 MB. Nothing is written before that folder exists |
| `~/.cache/opencode/agent-services-tui/<version>/` | a copy of the plugin's two source files for the terminal, `tui.tsx` and `bus.ts`: OpenCode cannot load them from its folder of packages. No data |
| `agent-services-<process>-<random>/<id>.output` in your temporary folder | the output of each command the model runs in the background, as the command printed it, at most 16 MB: **a password or key in it is not masked in this file**. The folder is made for your user alone and deleted when the conversation or OpenCode closes and by `/agent-services remove`; what a crash leaves is deleted when OpenCode starts next |

What the model gets of such an output is masked like any tool result while you are signed in, whichever tool reads it. A background command and
every program it starts, also one it leaves running when it is over, end with the conversation, with OpenCode (a crash included) and with
`remove`. Not ended: a program that detaches itself on purpose, such as a service, a scheduled task or one started with `setsid`.

The working methods, the rule tables and the toolbox index are held in memory for the session and reach the model as text added to a
message or a tool result; OpenCode then keeps them in its own database like every other message. A file with them is written only at
`methods on`.

The command `/agent-services`, the plugin's skill and a hidden agent for the small-model question are added to OpenCode's settings in memory only,
and one permission: the model may open files in three of the plugin's folders, `agent-reports`, `methods` and `kits`, and the output files of
background commands, without a question to you; for
every other file of the plugin's OpenCode asks you, as for any file outside the project. What your own config says of files outside the project
(`external_directory`) goes before it. The
plugin changes no file of OpenCode's; `opencode plugin` writes the two entries that load it.

The plugin also reads your OpenCode sessions, through OpenCode's own interface: this conversation's messages for how calls and
turns ended, for the context use and, after a compaction, for your own earlier messages; and, for the usage figures, the latest 1,000 sessions of all
folders: their token counts, models and times and, to count your prompts and your own time, the text you typed. What leaves this computer of that is
in section 1.

While you are signed in, a password or key in a known format in your prompt is replaced by a mark before OpenCode stores or sends the
prompt, one in a tool's result before the model gets it and OpenCode stores the result, and one in the model's own answer before OpenCode
stores the answer. Before each request to the model the plugin masks what the conversation still holds, for example from before the sign-in.
That does not cover the model's reasoning text and what it writes into a tool call. While an answer is written, the screen shows it unmasked.
Signed out, nothing is masked.

**What the plugin does not see or cannot guard:**

- A command you type yourself with `!` passes no hook: it is not guarded and nothing is backed up before it. OpenCode stores its output first;
  where that holds a password or key in a known format, the plugin then writes the stored output again with the mark (only if the conversation
  had a message since OpenCode started), and the model gets the masked one. OpenCode's database keeps the unmasked output in its record of events.
- The guards read the command, not what it starts: what a script file does is not seen. That holds for one that calls OpenCode's own server (when
  that listens on a port: `opencode serve`, `--port`) too, for example to answer a question or a permission request in your place, or to send a
  message as if you had typed it. A command that says openly that it answers for you there is refused, and so is one that gives a
  conversation the override or an `/agent-services` command (`opencode run` too). Any other message of the model to a conversation passes.
- Other plugins of yours run in the same process and see and can change the same things; they can also read OpenCode's events.
- A tool result that OpenCode cuts because it is long is saved whole in a file of OpenCode's before the plugin gets it: a secret in that file is
  not masked. While a command runs, the terminal shows its output unmasked, and OpenCode's database keeps it so in its record of events.
- A guard that fails by an error of its own refuses the call; every other part of the plugin that fails is left out, and the conversation
  goes on.

It can start a turn in this conversation: when a usage limit was lifted, after a checkpoint, for a goal push, and at the end of a
turn when the work is not done. This uses your quota. It never writes to a conversation of yours other than this one and its subagents, and it never
approves a call for you.

**Your sign-in is stored unencrypted.** Anyone using your account on this computer, and any software under it, can read the
token and device key, and a copy works as your sign-in until the token is replaced or you sign out. `/agent-services logout`
ends the sign-in on the service and deletes the token; do that on a shared or retired computer.

Plugin version 0.1 kept its sign-in in `%LOCALAPPDATA%\agent-services\opencode` (Windows) or `~/.local/state/agent-services/opencode`.
This version neither reads nor deletes it; you can delete that folder. The old sign-in ends after 30 days unused, or at once when you sign in with this version and your account has no seat left.

## 5. What comes back

Each answer has a fixed shape: the sign-in check (accepted, plan, routes, your company's settings and view);
subagent routing (route, pass or deny, model and effort, reason code, hint, short rules, a routing line and, when
asked, the routing table as text); checkpoint timing and turn advice (short lines labelled
`agent-services suggestion`); run limits for a command head; the planning-gate verdict; the working methods and
just-in-time items (text, each checked against its SHA-256 and cleaned of invisible characters); toolbox packs;
savings, report and activity figures; the company summary for admins; the rule tables with the support address (only
for a signed-in account with an active license; held in memory, shown by `/agent-services status`); and switches.
Served content (methods, rule tables, toolbox packs and kits) carries a copyright notice (Copyright Yi Zhang, all rights
reserved), is confidential and is licensed for internal use only under the terms. The request log keeps each item's id and
SHA-256 but not its text.

## 6. What you can turn off

Type `/agent-services` and these words, or choose them in its menu.

| To stop | Words |
|---|---|
| everything sent to the service, and every engine that needs the served tables | `logout` |
| the upload of the daily usage summary and the weekly email | `sharing off` (the email alone: `sharing mail off`) |
| the working methods, the turn advice and the planning gate | `methods off` |
| subagent routing | `routing off` (back: `routing suggest`, the default, or `routing strict`) |
| automatic methods approval | `methods auto off` (off by default) |
| the question to your small model | `checkpoint judge off` |
| all hooks, the guards and backups included | take the plugin's entry out of the `plugin` list in your OpenCode config, then start OpenCode again |
| everything on this computer | `remove`, then take the plugin's entries out of the `plugin` lists in your OpenCode config and in `tui.json` |

`/agent-services remove` signs out, takes its line out of `AGENTS.md` and deletes `~/.agent-services/opencode`. It leaves the device
id and the backups, which the Claude Code plugin shares, your projects' `.agent` folders and git snapshots, and what the
service keeps for your account.

## 7. The company brain, the ledger and company kits

Off until your company set them up (in Claude Code or in the browser) and you joined with `brain setup` on this computer. They stop after "brain leave" or
"logout". All texts below are encrypted on this computer before they are sent. Our service holds no key that opens them.

**What goes to your company, and who can read it**

| What | When | Who can read it |
|---|---|---|
| A lesson recorded with grade E2 or E3: its text, grade, time and a keyed hash of the project folder | when it is recorded, at most 20 a day together with decisions | admins and curators of the company brain |
| A decision recorded with `share`: the same, without a grade | the same | the same |
| Ledger entries: every decision; each side effect recorded (key, kind, state, request); each delivery (summary, file paths); each refusal by the plugin's rules (rule, tool, a hash of the input, never the command); changes of the member list; session and subagent ids and times | at the end of a turn, and after 50 entries or 15 minutes | the company's admins and auditors |
| A published version of the brain | when an admin runs "brain publish" | every member of that brain |

Your own entries stay open to you, and the person with the recovery sheet of your company can open them. The admin's
view described in section 3 comes on top of that. Secrets in a known format are hidden in every one of them. Lessons and
shared decisions also lose phone numbers and email addresses, local IP addresses, paths in your home folder and the terms your company
listed; an entry where one is still found afterwards is not sent.

**What our service sees:** your company's id, account and device ids, public keys and roles, random ids, the kind, version,
rounded size and time of each encrypted object, checkpoint hashes and entry numbers, and your IP address as for every
request. With "brain storage own" the encrypted objects go to your company's folder instead, and the ledger gets no
receipts from the service.

**How long it keeps them:** ledger entries, lessons, checkpoints and their receipts 395 days, the newest 10 versions of the
brain (your company can change both), a device that waits for approval 14 days, the member list and the encrypted keys while
your company uses the brain. When your account is erased, your ledger entries stay with the company; your inbox items go.

**Company kits**, only if your company bought one: know-how that our operator writes for your company, so the operator knows its
text. It is sealed to your company's admins; "kit accept" puts it into the company brain, where every member can read it. The
service is told that a kit version was accepted or exported, with a hash. A kit not accepted within 30 days is deleted. For 30
days after your company's license ends, an admin can still write the brain and the kits as plain files with "kit export".

**What stays on this computer**

| Where | What |
|---|---|
| `~/.agent-services/opencode/sealed/` | your key to the brain and ledger, separate from the one of Claude Code. Windows (DPAPI) or the macOS Keychain protects it for your user. Linux has no key store the plugin can use: the file is plain, in a folder closed to other users. A program running as you can use the key on every system. "brain leave" keeps it; "remove" deletes it |
| `.agent/ledger/` in a project | the ledger entries as plain text |
| `~/.agent-services/opencode/brain-work/` | for an admin or curator: the lessons that wait, opened, and the review files, as plain text |
| your Documents folder | ledger exports, plain text |

The brain itself is opened in memory. The model sees a company pack when it opens one, and OpenCode keeps that in its database.
