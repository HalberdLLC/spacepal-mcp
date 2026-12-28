// What sync_space changes on each desktop, worked out before anything is sent to Spacepal.
import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

const PROJECT_FILE = /^(package\.json|package\.swift|pyproject\.toml|requirements\.txt|cargo\.toml|go\.mod|composer\.json|gemfile|deno\.jsonc?|pubspec\.yaml|project\.godot|index\.html|readme(\.md|\.txt)?|.+\.xcodeproj)$/i;
const HOME_FOLDERS = new Set(["Applications", "Desktop", "Documents", "Downloads", "Library", "Movies", "Music", "Pictures", "Public"]);

/** The project a terminal's folder belongs to: the git repository around it, else the folder itself when it holds a
 *  project file. Null for the home folder, the folders above it and the ones every Mac has (Downloads, Desktop…). */
export async function projectRoot(folder, home = homedir()) {
  const above = (d) => d === "/" || d === home || home.startsWith(`${d}/`);
  for (let d = folder; !above(d); d = dirname(d)) if (await stat(join(d, ".git")).catch(() => null)) return d;
  if (above(folder) || (dirname(folder) === home && HOME_FOLDERS.has(basename(folder)))) return null;
  return (await readdir(folder).catch(() => [])).some((f) => PROJECT_FILE.test(f)) ? folder : null;
}

/** Several terminals on one desktop: the project most of them are in, the first one listed when it is a tie. */
export function mainFolder(roots) {
  const count = new Map();
  for (const r of roots) if (r) count.set(r, (count.get(r) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** True for a desktop nobody named: it still reads "Desktop 4" (or a name Spacepal took from its main app). */
export const isUnnamed = (s) => (typeof s.hasCustomName === "boolean" ? !s.hasCustomName : /^Desktop \d+$/.test(s.name));

/** A line for the answer when Spacepal does not know a desktop's project folder (the App Store version cannot see where the terminals are):
 *  what is in the folder the agent works in. Said, not set: the agent knows which desktop it was asked about, the one in front may be another by now. */
export function ownProjectHint(root, info, known = []) {
  if (!root || !info || known.includes(root)) return null;
  const name = info.name.slice(0, 60).trim();
  return `The folder you work in, ${root}, is the project "${name}"${info.logo ? ` with the logo ${info.logo}` : ""}. If the desktop you were asked about is its: ` +
    `${info.logo ? `sync_space with space and logo "${info.logo}"; ` : ""}and when it has no name or note yet, rename_space with "${name}"` +
    `${info.logo ? "" : ` and symbol "${info.symbol}"`}, set_space_note${info.description ? ` with "${info.description}"` : ""}.`;
}

/** The changes for one desktop. The logo and its colour always follow the project. A desktop nobody named also gets the
 *  project's name, its one-line description as the note and, without a logo, a symbol. What a person set stays. */
export function syncPlan(space, info, { logo = null, taken = [] } = {}) {
  const plan = {}, file = logo ?? info?.logo ?? null, unnamed = isUnnamed(space);
  if (file) plan.logo = file;
  if (!file && !space.color && info?.color) plan.color = info.color;
  if (!unnamed || !info) return plan;
  if (!file && info.symbol) plan.symbol = info.symbol;
  const name = info.name.slice(0, 60).trim();
  if (taken.some((t) => t.toLowerCase() === name.toLowerCase())) plan.nameTaken = name;
  else plan.name = name;
  if (!space.note && info.description) plan.note = info.description;
  return plan;
}
