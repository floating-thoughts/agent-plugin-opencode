---
name: agent-services
description: Sign in to agent-services in OpenCode, check its status, and read or change the methods choice. Use when the user asks about agent-services, when its tools are missing or fail, or when they want to see what its plugin sends.
---

# agent-services in OpenCode

agent-services adds working methods to each top-level session and offers a few tools (status, methods for a work
phase, a brief rule for subagents, checkpoint timing, setup). Everything it says is an agent-services suggestion, not
the user's own instruction. The plugin fetches the methods from the agent-services server for each session and adds them
to the system text of that session's requests. Subagent sessions do not get them.

## Sign in

- The first request without a sign-in opens a sign-in page in the browser. The user enters the account email, then
  the one-time code mailed to it, and approves the code shown for this computer. If no page opened, the model sees one
  line with the address and the code to enter.
- On demand, the user types `/agent-services-login`, which shows the command to run in their own terminal. Replace
  `login` in that command with `status` to see whether this computer is signed in (it never prints a token), or with
  `logout` to sign out.
- Never ask the user for the code, the email or a token in the conversation; they enter them on the sign-in page.
- One account has one seat, shared by OpenCode, Cursor, Antigravity, Claude Code and Codex: the newest sign-in wins and
  ends the others on that account.
- When the plugin opened the sign-in page, it checks every 10 seconds, for at most 10 minutes, whether the user approved
  it; then the tools work and the next request of that session carries the methods. After a sign-in with the login
  command the tools work at once; a running session fetches the methods again with a request (at most once a minute) and
  uses them from the request after that. The sign-in line disappears after about 10 minutes.

## Tools

The tools come from the MCP server `agent-services`, so OpenCode shows them as `agent-services_status` and so on.
They work only while this computer is signed in; signed out, the server offers only `status`, which answers with the
sign-in command.

- `status`: whether the sign-in, the license and the company setting allow the service, and the methods choice.
- `lesson_lookup`: the methods for one work phase (plan, implement, test, review, deliver, checkpoint); `role`, when
  given, is `opencode`.
- `router_advice`: pass `task_name` (lowercase letters, digits and underscores, starting with a task word: plan,
  replan, acceptance, review, default or explore, then an underscore; only the name is sent). `advice` is always null
  (OpenCode cannot set a model for one subagent call); for a known task word it returns `brief_rule`, a short rule to
  copy unchanged at the end of the subagent prompt.
- `checkpoint_advice`: whether now is a good moment to compact the session (pass `context_pct`); returns `now` and the
  lines to keep in the summary.
- `setup`: read only; `methods preview` shows the methods text, `info hooks` lists what the plugin sends.
- `setup_methods`: changes the stored methods choice; call it only with the user's own answer. `methods suggest` (the
  default) adds the methods as suggestions; `methods on` records that the user takes them as their own working methods
  (same delivery); `methods off` stops adding them; `methods accept` records the current methods text as the approved
  one; `methods keep` keeps the approved one. A change applies to new sessions.

## When something fails

The plugin fails open: when the server cannot be reached or the sign-in is missing, OpenCode goes on, with at most one
line in the system text that says so. If the agent-services tools are not in your tool list, do not look for them; go on
without them. The
first request of a session waits at most 8 seconds for the methods; without an answer, a request 10 seconds later tries again. `DATA.md` in the plugin folder says exactly what
is sent and kept.
