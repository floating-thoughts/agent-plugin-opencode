# agent-services for OpenCode

Working methods for the phase your work is in, a fitting model for each subagent, guards against leaked secrets and lost
files, task records that survive a compaction, and undo. It needs an agent-services account and OpenCode 1.18 or a later
1.x; it runs inside OpenCode and needs no other program. What it sends, keeps and stores: [DATA.md](DATA.md).
Licence: [LICENSE](LICENSE).

## Install

In a terminal:

```
opencode plugin "agent-services-opencode@git+https://github.com/floating-thoughts/agent-plugin-opencode.git#v0.4.0" --global --force
```

It adds one entry to the `plugin` list of your OpenCode config (`opencode.json` or `opencode.jsonc` in `~/.config/opencode`)
and one to `tui.json` beside it, for the part in the terminal: the menu, the dialogs, the line at the bottom and the panel
in the sidebar. Everything else in the two files stays as it is. OpenCode fetches the plugin with `git`.

1. Start OpenCode again. It runs the hooks of every plugin in its list and asks nothing first.
2. Type `/agent-services login`. A dialog asks for your email address, then for the code mailed to you.
3. Type `/agent-services status`.

What you type after `/agent-services` goes to the plugin and not to the model. You can also ask the model in words
("agent-services status"); what only you may decide is still asked of you.

`opencode run` shows no dialogs: sign in once in the terminal, and it uses that sign-in.

**Background commands:** OpenCode has none, so the plugin adds `run_in_background` to its `bash` tool. The model gets an id and an output
file at once, goes on working, and is told when the command ends; if the conversation is idle then, that starts a turn. Your permission
rules for `bash` and the plugin's guards apply as to any command. All of them end, with every program they started, when the conversation or OpenCode
closes and with `/agent-services remove`. In `opencode run`, and in the desktop app on Windows, a command is always waited for.

**Savings page:** `/agent-services sharing page` writes your savings page as a file on this computer and opens it in your
browser; `/agent-services sharing page off` deletes it.

**Tool search:** ten or so of the plugin's tools are sent to the model with one line each; it looks their fields up when it needs one. That
halves what the plugin's tools add to every request. The tools of your MCP servers are left as they are: OpenCode gives a plugin no way to
shorten them that keeps their own permissions. OpenCode's own switch for that is `OPENCODE_EXPERIMENTAL_CODE_MODE`.

**Gaps OpenCode leaves:** a command you type yourself with `!` passes no hook, so it is not guarded and nothing is backed up
before it. Neither does the plugin look into a script file that a command runs. [DATA.md](DATA.md), section 4, has the list.

**How 0.3.0 was tested:** in the terminal and with `opencode serve`, on Windows, with OpenCode 1.18.32. OpenCode's desktop
app, macOS and Linux have not been tried. 0.4.0 adds one short suggestion to each message you send (keep going until only things that need you are left), checked with automated tests.

## Update

The plugin tells you once when a new version is out, and says so when it fixes a security problem. OpenCode never installs
it by itself: it keeps the version its entry names. The same command, with the new version, puts it in the place of the old
one:

```
opencode plugin "agent-services-opencode@git+https://github.com/floating-thoughts/agent-plugin-opencode.git#v0.4.0" --global --force
```

Then start OpenCode again. `/agent-services update` looks for a new version and gives you this command with it.

To let the plugin run that command itself, type `/agent-services update auto on`. It is off until you do. The plugin then looks at
most once a day, installs a newer version, and tells you; it counts from the next start of OpenCode. `/agent-services update auto off`
turns it off.

**From version 0.1:** the command replaces an entry made from the git repository. If you had copied the plugin into a folder
instead, first take `"./agent-services"` out of the `plugin` list and delete that folder. Then sign in once: this version has
a sign-in of its own and does not read the old one. You can delete what the old one left:
`%LOCALAPPDATA%\agent-services\opencode` on Windows, `~/.local/state/agent-services/opencode` elsewhere.

## One seat

OpenCode, Antigravity, Codex and Claude Code on one computer share one seat; each keeps its own sign-in. A sign-in on another computer
takes the seat there.

## Remove

Type `/agent-services remove` and confirm: it signs out and deletes `~/.agent-services/opencode`. Then take the entry that
names `agent-services-opencode` out of the `plugin` list in your OpenCode config and of the one in `tui.json`, and start
OpenCode again. OpenCode keeps its copy of the plugin in `~/.cache/opencode/packages`, in a folder whose name begins with
`agent-services-opencode`, and beside `packages` is `agent-services-tui`; without the entries they do nothing, and you can
delete both.

Copies of deleted files in `~/.agent-services/backups` and the `.agent` folders of your projects stay; delete them yourself
if you do not need them.
