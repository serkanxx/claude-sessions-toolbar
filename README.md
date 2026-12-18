# claude-sessions-toolbar (`arac-cubugu`)

A Claude Code plugin (a "mod") that adds a small toolbar above the prompt box, in the Code tab of Claude
Desktop and in Claude Code in the terminal. Its **Sessions** button opens a side panel that lists the
current project's desktop and terminal sessions, including those of other accounts signed in on this
computer, with their status, a search box and click-to-open.

Unofficial community plugin; not made or endorsed by Anthropic.

## Install

In a Claude Code terminal session, type this at the prompt, answer `y` to add the marketplace, then pick
a scope (user is recommended):

```
/plugin install arac-cubugu --marketplace serkanxx/claude-sessions-toolbar
```

From a shell:

```
claude plugin install arac-cubugu --marketplace serkanxx/claude-sessions-toolbar
```

In Claude Desktop, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins** →
**Add marketplace** with `serkanxx/claude-sessions-toolbar`, then **Add plugin**.

Start a new session after installing.

## The toolbar

- **Sessions** button with counters: ↻ running, ⌛ not finished (with activity in the last 7 days),
  ⚠ stuck. Click it to open or close the side panel. In the desktop app it is a single low pill that
  darkens on hover; its text uses the theme's color (black in light mode). The **on/off switch** inside
  the pill shows whether the panel is open (the knob slides when it changes). In the terminal the same row
  is drawn as text and inverts while pressed.
- **Hover hints** (desktop): point at ↻, ⌛, ⚠ or the switch and its meaning appears right of the pill,
  for example "1 session running" or "Panel closed: click to open".
- **Switching off hides the side panel** (desktop): closing the panel with the switch (or `/oturumlar`)
  also hides the whole side panel, other tabs such as Files, Changes or Terminal included. They are
  hidden, not closed. Switching on brings the Sessions panel back. Closing the panel's own tab with its
  × hides nothing else.
- **▾ on the right** collapses the toolbar completely. In the desktop app a **▴** chip then sits in the
  row under the prompt box, with the counts in it (for example `▴ Sessions: 2 running`); click it to bring
  the toolbar back. In the terminal a colored **▴** stays to the right of the prompt box. If the arrow is
  not visible, right-click in the conversation and choose **Show Sessions toolbar**, or type `/oturumlar`.
- `/oturumlar` opens or closes the panel, and brings the toolbar back if it is collapsed.
- Claude's own status line under the prompt is not used: Claude puts the plugin's registry name
  (`arac-cubugu`) in front of it, which a plugin cannot change, and the counts are on the toolbar anyway.

## The panel

- **Search** at the top: title, status, account, e-mail, worktree, note. Case, Turkish letters and word
  order do not matter; status words match in the UI language and in English. **✕** at the end of the box
  clears it.
- **Filter chips** (All / Running / Not finished / Finished) and **grouping** by Date (Today, Yesterday,
  This week…), Worktree, Account or None. Click a group heading to collapse or expand it.
- **Status icons**: spinner = running, hourglass = not finished, green tick = finished, red exclamation
  mark = stuck. Click an icon to set the status by hand; the manual mark clears itself once the automatic
  status reaches it.
- **Row actions**: 📌 pins (a "Pinned" group on top), ✎ adds a note (`#tags` work and are searchable),
  ⊘ hides. With **Hide finished** on, finished sessions (pinned ones excepted) and hidden ones stay out
  of the list; with it off, everything shows, hidden rows dimmed with ↺ to restore them. The switch is kept
  across sessions. A hidden session with new activity comes back by itself. The app's own archive is not
  touched.
- **Stuck sessions**: a session waiting for approval for more than 10 minutes, or whose turn stopped
  midway (within the last 24 hours), is marked red with how long it has been stuck.
- **Conflict warning**: when two open sessions edited the same file (in the last 3 hours) and the file is
  not committed yet, both rows read "⚠ file · also edited by: …".
- **Notifications** when a session of this project finishes or asks for approval:
  - Terminal session: a system notification and a short sound; with several sessions open, only one of
    them sends it.
  - Desktop session: a short in-app notice only (no sound). While the app is in the background, Claude
    Desktop sends its own system notification and sound (Settings → Notifications), so nothing arrives
    twice.
  - The 🔔 button in the panel cycles through sound / silent / off.
- **Clicking a session** (anywhere on the row but the icon) opens it: this account's desktop session in
  Claude Desktop; another account's desktop session also in Claude Desktop (`claude --resume <id>
  --desktop`, added to the current account; the conversation file is shared); a terminal session in a new
  terminal window (`claude --resume <id>`). Records that share one conversation (copies across accounts)
  are one row.
- **Account names** get a color each. For an account whose e-mail is found on this computer, only the part
  before @ is shown, and it is not clickable; in the **Accounts** row, hovering shows the full address. If
  two addresses share the part before @, both are shown in full. An account with no e-mail found reads
  "This account" or "Other account …"; double-click it in the **Accounts** row to give it a name, which
  then shows on all its rows.
- The dim line at the bottom of the panel shows the running version (for example `arac-cubugu 0.4.6`).

A session counts as finished only when the app's own turn summary says so; older sessions without that
summary show as not finished. Archived sessions are not listed.

## Language

Fixed labels (toolbar, buttons, filters, status names, hints, notifications) follow Claude's own UI
language. Session titles and the app's turn summaries are data and are not translated.

- With Claude Desktop installed, its language: the one picked in its Settings; if none is picked, the one
  the app itself picks from the operating system's preferred languages. The app then picks only German,
  English, Spanish, French, Hindi, Indonesian, Italian, Japanese, Korean or Portuguese by itself; other
  languages (Turkish included) apply once picked in Settings.
- Without Claude Desktop, in this order: Claude Code's `language` setting, `LC_ALL` / `LC_MESSAGES` /
  `LANG`, the operating system's preferred languages.
- English when the language found is not one of those below.

Languages: English, Turkish, German, French, Spanish, Italian, Portuguese, Dutch, Russian, Ukrainian,
Japanese, Korean, Chinese (Simplified and Traditional), Hindi, Indonesian. Only Turkish and English are
reviewed; corrections and new languages go in `hooks/metinler.ts`.

When the app's language changes, the labels switch in a new session, when the panel opens, on **Refresh**,
or within 30 seconds while the panel is open.

## What it reads, runs and calls

Everything stays on this computer; the mod sends nothing over the network.

- Reads: `%APPDATA%\Claude\claude-code-sessions\` (desktop session records of all accounts),
  `~/.claude/sessions/` (running sessions), `~/.claude/projects/<project>/*.jsonl` (terminal sessions),
  `~/.claude.json`, `~/.claude.json.backup` and `~/.claude/backups/` (only the accounts' e-mail and name).
- For the language it reads `%APPDATA%\Claude\config.json` (only the UI language, `locale`), Claude
  Code's `language` setting and `~/.claude/settings.json` (only `language`), `LC_ALL`, `LC_MESSAGES` and
  `LANG`. No other field of these files is kept. When the operating system's language list is needed (rule
  above), it is asked once: `reg query "HKCU\Control Panel\International\User Profile" /v Languages` (on
  macOS `defaults read -g AppleLanguages`).
- For conflicts it reads only the file paths of file-editing calls in open sessions' transcripts (at most
  the last 2 MB the first time, then only what was appended).
- Runs: `tasklist` (to tell which sessions are running), `rundll32 url.dll,FileProtocolHandler` (to open a
  `claude://` link), `cmd /c start … claude --resume …` (to open a session) and
  `git --no-optional-locks status --porcelain` (only when two open sessions edited the same file, to see
  whether it is committed; it takes no lock and does not block the other sessions' git work).
- Calls (desktop only): the desktop app's own view tool (`ccd_view`, `close_pane` with `all`) when you
  switch the panel off, to hide the side panel.
- Manual statuses, account names, notes, pins, hidden sessions, preferences and the scan cache are kept in
  the mod's own store (`$.store`); parallel sessions do not overwrite each other's changes.
- Scanning runs in the background for the whole session (every 4 s while the panel is open, every 20 s
  while it is closed; running-session records every 3 s). When the version changes, the cache is rebuilt
  once; that first scan takes a few seconds.

## Limits

- Tested on Windows only. On macOS the desktop records path is a guess, and opening a session copies the
  command to the clipboard instead of opening a terminal.
- The toolbar's outer frame and spacing belong to the app; the mod can only shrink what is inside it (the
  toolbar is drawn as one row).
- Hover hints appear in the toolbar row next to the pill, not as floating tooltips: the toolbar is one row
  high and the app clips anything drawn outside it. In session rows the full e-mail does not appear on
  hover (the whole row is one button); it does in the **Accounts** row.
- The spinner is drawn as an image inside a button so that it can be clicked; in the desktop app it may
  look static.
- Text sizes come in steps: session titles one step up (`heading`), details in the smallest step
  (`caption`); there is no smaller one. The search box height belongs to the app.
- On Windows the notification sound plays only in Claude Desktop (the terminal cannot play sounds); the
  local notification's own sound follows the app's notification settings.
