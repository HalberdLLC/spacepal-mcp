---
name: spacepal
description: Set up and tidy the macOS desktop (Space) the user is on with the Spacepal MCP server. Gives it its project's name, logo and colour, a note and a wallpaper, does the same for every other desktop nobody has named yet, moves browser tabs and windows to the desktops they belong on, pulls this desktop's own tabs here, and opens what the project needs. Use when the user types /spacepal or $spacepal, or asks to "tidy this desktop", "set up this Space", "bring my tabs here", "masaüstünü toparla", "tidy all my desktops", "tüm masaüstlerini toparla".
---

# /spacepal: put this desktop in order

Work on the desktop (Space) the user is on now, through the Spacepal MCP server's tools. This skill names them by their own names (`list_spaces`, `tidy_report`…); your app shows them with its own prefix, such as `mcp__spacepal__list_spaces` in Claude Code (`mcp__plugin_spacepal_spacepal__…` as a plugin), `spacepal.list_spaces` or `spacepal__list_spaces` elsewhere. Use whichever your app has.

The same skill works in Claude Code (`/spacepal`), Codex (`$spacepal` or `/skills`), Gemini CLI, Cursor and GitHub Copilot (ask for it by name, or say "tidy this desktop"). Arguments narrow the job: `tidy` only tidies tabs and windows, `name` only names and styles, `here <project>` pulls a project's tabs here, `all` tidies every desktop at once (section 6), `wallpaper` gives every desktop a wallpaper that fits its name (step 2). With no argument do steps 1 to 5: this desktop in full, and a name, logo and colour for every other desktop that has none yet.

If the Spacepal tools are missing, tell the user how to add the server to the app they are using, then stop:
- Claude Code: `claude mcp add -s user spacepal -- npx -y spacepal-mcp`
- Codex: `codex mcp add spacepal -- npx -y spacepal-mcp`
- Gemini CLI: `gemini mcp add -s user spacepal npx -y spacepal-mcp`
- Cursor, GitHub Copilot and others: add a stdio server named `spacepal` with the command `npx -y spacepal-mcp` to the app's MCP settings.
Then start a new session. If they say Spacepal is not running, say so in one line and stop. Tab and window tools are only in the direct version of Spacepal; if they fail, skip that step and say why.

## 1. Understand this desktop

- `current_space` and `list_spaces`: this desktop's number, name, note, icon, apps; the other desktops' names and notes.
- If the working folder or this desktop's project folder is a code project, `inspect_project` on it. `agent_sessions` shows the AI coding agent sessions (Claude Code, Codex, Gemini CLI) here.
- `tidy_report`: every Chrome window with its tabs and desktop, plus what each desktop is for (folder, repositories, dev server ports).

Decide in one sentence what this desktop is for (a project, a client, mail and chat, music...). Base it on the folder, the apps and the tabs actually here, not on guesses.

## 2. Name, logo, colour, note, wallpaper

One call does most of it, so make it first:
- `sync_space` for this desktop, every time (also when it is already set up). It finds the project's logo in the desktop's folder, makes it the desktop's icon image (menu bar, overview, Mission Control labels) and takes the colour from the logo itself; when no logo is found the current icon stays. A desktop with no name of its own yet ("Desktop 4") also gets the project's name and a one-line note.
- Other desktops have no name yet either (`list_spaces`: `hasCustomName` false)? Call it with `all: true, only_unnamed: true` instead: this desktop and all of those get their project's name, logo and colour in one go. If this desktop had a name already, call it once more for this one. Desktops somebody named are never touched this way.
- For a desktop without a project folder, pass `logo` with the product's logo file if you find it (a sibling repo, `brand/`, `public/`). Prefer a square mark or app icon over a wide wordmark.

Then fill in what is still missing or clearly wrong on this desktop:
- `rename_space` with a short name (the project or client name, as the user writes it elsewhere) when it still has none or the name does not match what is on it, and, when no logo was found, an SF Symbol and a #RRGGBB colour that differs from the neighbouring desktops.
- `set_space_note` with one line: what it is for, and the folder or URL when there is one. Keep an existing note unless it is empty or wrong.
- Wallpaper, when the desktop has none (`list_spaces`: `hasWallpaper` false) or the user asked (`wallpaper` argument: every desktop): `set_space_wallpaper`. Use a real photo only when you can make or get one you are allowed to use (an image-generation tool you have, or a file the user gave) and pass it as `image` (absolute path or https address); otherwise `generate: true`, which makes an elegant wallpaper with the project's logo in the desktop's colour (its icon when there is no logo). When `list_spaces` shows no `projectFolder` for the desktop, also pass `logo` with the file `sync_space` used, or the wallpaper falls back to the plain symbol. Set name, icon and colour first, the generated wallpaper uses them. Never replace a wallpaper the user set themselves (`wallpaperSource` "file") unless they asked; one Spacepal generated may be regenerated. Report old → new.
Do not rename a desktop the user clearly named themselves. Every change here is easy to undo; report the old values so the user can ask for them back.

## 3. Tidy tabs and windows

1. Spacepal's own suggestions (dev server ports, repositories, desktop names in addresses) are safe: if `tidy_report` lists any, call `tidy_up`.
2. Then judge the rest yourself, but only what touches this desktop:
   - tabs in this desktop's windows that clearly belong to another desktop's project or client: `move_tab` with that desktop;
   - tabs on other desktops that clearly belong here: `move_tab` without `space` brings them here;
   - a whole window that belongs here or elsewhere: `move_browser_window`.
   "Clearly" means the address names the project, its domain, its repository, its admin or dashboard, or its client. Sites people keep everywhere (ChatGPT, Claude, Gmail, Google search, calendars, docs home pages) stay where they are. When unsure, leave it and list it.
3. Tabs that sit on two other desktops (neither is this one): do not move them; list them at the end as suggestions.

## 4. Bring what the project needs

- A dev server of this desktop's project is running (`list_spaces`/`tidy_report` ports) but no tab shows it: `open_url` with `http://localhost:<port>`.
- The project has a repository and no tab of it is open, and the user asked for a full setup: offer, do not open unasked.
Never start servers, terminals or apps the user did not ask for.

## 5. Report

Answer in the user's language, short:
- what this desktop is for, and the name/logo/colour/note/wallpaper set (with the old values if changed, and the logo a generated wallpaper used); the other desktops that got a name, one line each;
- what moved where, one line each, with the reason;
- what you left alone and why, as suggestions the user can approve.
Optionally one line from `time_spent` for this desktop today.

## 6. `all`: every desktop (Spacepal Pro)

1. Names, logos and colours first, so everything after this knows which desktop is which: `sync_space` with `all: true`. Every desktop with a project folder gets its logo as icon and the logo's colour, and its name and note when it had none; desktops with no logo keep their icon. Name the ones it found no folder for from the apps and tabs there (`rename_space`).
2. Name the terminals: `terminal_sessions`, then `rename_terminal` for each tab whose name does not say what it is ("Project · topic", from the desktop or folder and the Claude session's latest requests). Renaming is easy to undo, so do it without asking.
3. `tidy_all_report` (app windows on every desktop, with hints) and `tidy_report` (Chrome tabs). If `tidy_all_report` says it is part of Pro, say so in one line and stop.
4. Decide for each window and tab which desktop it belongs on, from the desktops' names, notes and folders and the window titles and addresses. Follow Spacepal's hints: windows marked `fits` (including terminals) stay; `suggest` is a sure match. Anything that belongs to no desktop (general browsing, news, shopping, stray documents) goes to the general desktop (`move_app_window` with "Inbox": the one the user picked, one named Inbox, General or Chat, or one whose note says general browsing, else desktop 1; tidy_all_report gives its name as generalDesktop). Names need not match exactly: something clearly part of a desktop's project or client belongs there. Terminals go by their folder; for ones the report leaves undecided, judge from the tab name and folder.
5. Show the plan first, grouped by destination ("→ API: 4 windows, 6 tabs"), with one line per item and the reason. Ask before moving anything.
6. After the user agrees: `tidy_up` for Spacepal's own tab suggestions, then `move_tab` / `move_browser_window` for tabs and Chrome windows and `move_app_window` for other windows. Leftovers go with "Inbox" to the general desktop.
7. Optional, when the user asked for wallpapers too (`all wallpaper`) or agrees when you offer: step 2's wallpaper rule for each desktop without one.
8. Report what moved and what could not (on some macOS versions only the front window moves). The user can undo the last run from the menu (Undo Tidy Up) for five minutes.

## Rules

- No deleting: never close tabs or windows, remove desktops, or apply profiles or templates from this skill.
- Ask before moving more than 15 tabs at once; for `all`, always show the plan and ask first.
- Some apps ask the user to approve each tool call; that is fine, keep the same order.
- Addresses are private: do not repeat full URLs with tokens; the report already drops query strings.


