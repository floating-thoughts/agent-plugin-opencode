---
name: agent-services
description: Use for agent-services in OpenCode - sign-in, status, setup, working methods, model routing, savings, company and members, task state, checkpoint, backups and undo, override, goal push, hooks, data questions, update and removal.
---

# agent-services in OpenCode

The user types `/agent-services` for a menu, or `/agent-services <words>`; you never see those words or their answers. When the user asks
you in words instead, you call the plugin's tools. Their names begin with `agent-services_`. Its suggestions rank below the user's and the
project's own instructions.

- Read with `setup_read`, change with `setup`, end with `setup_end`; each takes one `command` (some a `value`). `setup_read` `help`
  gives the sign-in state and every word.
- Change something only when the user asked for that change in this conversation. What only they may decide opens a dialog; an
  unanswered one changes nothing. Never answer for them or look for another way.
- Where no dialog can be shown (the desktop app), a tool says so and asks you to call the `question` tool with the header
  `agent-services`: do that once, then send the same call again. The plugin puts its own question in and takes the answer from OpenCode, not from you.
- Never ask for an email address, a sign-in code or a key in the chat, and never repeat one. Without a dialog the user types them
  after `/agent-services`.
- Only the main conversation changes settings, never a subagent.

| The user wants | Call |
|---|---|
| to sign in; to enter the mailed code again | `setup` `login`; `setup` `code`. Without a dialog: they type `/agent-services login` |
| to sign out | `setup_end` `logout` |
| the state, the plan, what to do next | `status`; the whole report: `setup_read` `status`; the local engines: `setup_read` `check` |
| to finish the setup | `setup` `setup` |
| what is sent and stored | `setup_read` `info data`, all of it `setup_read` `info data full`; the requests of a day `setup_read` `info log` |
| what the hooks do | `setup_read` `info hooks` or `setup_read` `info hooks full` |
| why an MCP server does not connect | `setup_read` `mcp check`, with its name as value or none for all. It starts each local server once and sends each remote one a request with its configured headers |
| why they were signed out | `setup_read` `info signouts` |
| the working methods | `setup_read` `methods`, `setup_read` `methods preview`, `setup_read` `methods diff`; `setup` `methods suggest`, `setup` `methods on`, `setup` `methods off`, `setup` `methods approve`, `setup` `methods keep`, `setup` `methods revert`, `setup` `methods auto on`, `setup` `methods auto off` |
| methods of one phase | `lesson_lookup` |
| models for subagents | `setup_read` `routing`, `setup_read` `models table`; `setup` `routing suggest`, `setup` `routing strict`, `setup` `routing off`; limits: `setup` `models set`, `setup` `models clear`; this session: `setup` `models use`; one dispatch: `router_advice` |
| savings and the upload | `savings`, `setup_read` `sharing`, `setup_read` `sharing preview`; `setup` `sharing on`, `setup` `sharing off`, `setup` `sharing mail on`, `setup` `sharing mail off`; `setup` `sharing page` (only when the user asks to see it), `setup` `sharing page off` |
| the company | `setup_read` `company view` (anyone); its admin: `setup_read` `company`, `setup_read` `members`, `setup` `members add`, `setup_end` `members remove`, `setup` `company mail on`, `setup` `company mail off` |
| to set up the company brain | in Claude Code or in the browser. Never ask for the recovery key or a part of it. Joining works here: `setup` `brain setup` with the organisation code as value |
| tasks, plan, evidence, questions | `task_state`; lists: `setup_read` `inbox`, `setup_read` `jobs`, `setup_read` `audit`, `setup_read` `receipt` |
| a checkpoint | `checkpoint`. Also call it unasked, at a moment you choose: after a finished, verified piece of work or before an unrelated task. A second opinion on the moment: `checkpoint_advice` |
| a file or a working tree back | `undo_preview` first, show what would change, then `undo`; it asks the user |
| to understand a refusal | say what was refused and why. A guard is lifted only when the user asks for it and answers the dialog |
| know-how for a tool | `toolbox` with key `index`, then a listed key |
| a newer version | `setup_read` `update` names it and gives the command that installs it. Pass it on; run it only when the user asks you to. OpenCode has to be started again afterwards |
| to remove the plugin | `setup_end` `remove`, then the user takes its entries out of `opencode.json` and `tui.json` |

Goal push (the owner's account only): `task_state` op `push_start` when the owner asks to keep working towards a goal; it asks
for confirmation. Record progress with its op `push_progress`. Only the owner ends it, by typing "stop pushing".

When something does not work:

- A command the user types himself with `!` passes no hook: no guard and no backup.
- "Its server plugin does not answer": `opencode.json` does not list the plugin, or OpenCode was not started again since.
- The menu is missing but `/agent-services login` works: `tui.json` does not list the plugin.
