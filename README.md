# agent-services for OpenCode

Working methods once per session and the agent-services tools for OpenCode, from the agent-services server. Needs an
agent-services account. What the plugin sends and keeps: `DATA.md`. Licence: `LICENSE`.

Requirements: OpenCode 1.18 or newer. Windows with Windows PowerShell 5.1 (built in), or macOS or Linux with `sh` and
`curl`.

## Install

Choose one way, not both.

**From the git repository.** Add this line to your OpenCode config (`~/.config/opencode/opencode.json`, on Windows
`%USERPROFILE%\.config\opencode\opencode.json`) and restart OpenCode, which installs the plugin itself:

```
"plugin": ["agent-services-opencode@git+https://github.com/floating-thoughts/agent-plugin-opencode.git"]
```

**As a folder.** Copy this folder (the one that holds `plugin.js`) to `~/.config/opencode/agent-services`, add this
line to the same config, and restart OpenCode:

```
"plugin": ["./agent-services"]
```

The plugin never edits your config files. While OpenCode runs, it adds these to the config in memory:

- an MCP server `agent-services` (not when you already have a server with that name);
- a command `/agent-services-login` (not when you already have one with that name);
- its own `skills` folder.

## Sign in

Start a session. The first request opens the agent-services sign-in page in your browser: enter your account email,
then the code mailed to you, and approve the code shown for this computer. Or type `/agent-services-login` in
OpenCode: it shows the command to run in your terminal. With the folder install that command is:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "%USERPROFILE%\.config\opencode\agent-services\hooks\as.ps1" login opencode
sh ~/.config/opencode/agent-services/hooks/as.sh login opencode
```

(the first line in the Windows Command Prompt, the second on macOS and Linux). Replace `login` with `status` to check
the sign-in, or with `logout` to sign out. One account has one seat, shared with the Claude Code, Codex, Antigravity
and Cursor plugins: the newest sign-in wins.

## Update and uninstall

Folder install: replace the folder with the new one and restart OpenCode. Git install: OpenCode keeps the installed
copy; to get a newer one, delete the `agent-services-opencode...` folder under `~/.cache/opencode/packages` and
restart OpenCode.

To uninstall, sign out first (`logout` above), remove the line from `plugin` in your config, delete the folder (folder
install) and restart OpenCode.
