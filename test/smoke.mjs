// Starts the server over stdio and checks the tool list and schemas. Needs no Spacepal,
// so it runs on any OS (the tools themselves only work on a Mac with Spacepal running).
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { join } from "node:path";

const server = fileURLToPath(new URL("../index.js", import.meta.url));
const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [server] }));

const { tools } = await client.listTools();
assert.equal(tools.length, 34, "expected 34 tools");
assert.ok(tools.some((t) => t.name === "set_space_wallpaper"), "set_space_wallpaper missing");
assert.ok(client.getInstructions()?.length > 100, "server instructions are missing");
for (const tool of tools) {
  assert.ok(tool.description?.length >= 80, `${tool.name}: description too short`);
  const a = tool.annotations ?? {};
  for (const hint of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
    assert.equal(typeof a[hint], "boolean", `${tool.name}: ${hint} missing`);
  }
  for (const [name, prop] of Object.entries(tool.inputSchema.properties ?? {})) {
    assert.ok(prop.description, `${tool.name}.${name}: parameter has no description`);
  }
}
const readOnly = tools.filter((t) => t.annotations.readOnlyHint).map((t) => t.name).sort();
assert.deepEqual(readOnly, ["agent_sessions", "current_space", "inspect_project", "list_profiles", "list_spaces", "terminal_sessions", "tidy_all_report", "tidy_report", "time_spent"]);

const { prompts } = await client.listPrompts();
assert.deepEqual(prompts.map((p) => p.name), ["new_project", "name_terminals"]);
assert.match((await client.getPrompt({ name: "name_terminals", arguments: {} })).messages[0].content.text, /rename_terminal/);
assert.match((await client.getPrompt({ name: "new_project", arguments: { folder: "~/code/x" } })).messages[0].content.text, /inspect_project/);

// set_space_wallpaper: argument checks run before Spacepal is needed.
const wp = tools.find((t) => t.name === "set_space_wallpaper");
assert.deepEqual(Object.keys(wp.inputSchema.properties).sort(), ["generate", "image", "logo", "remove", "space"]);
for (const args of [{ space: 1 }, { space: 1, generate: true, remove: true }, { space: 1, image: "relative/photo.jpg" }, { space: 1, image: "http://example.com/a.png" }]) {
  const res = await client.callTool({ name: "set_space_wallpaper", arguments: args });
  assert.ok(res.isError, `set_space_wallpaper should refuse ${JSON.stringify(args)}`);
}

await client.close();

const { imageKind, wallpaperArgsError } = await import("../wallpaper.js");
assert.equal(wallpaperArgsError({ generate: true }), null);
assert.equal(wallpaperArgsError({ remove: true }), null);
assert.equal(wallpaperArgsError({ image: "/Users/me/a.jpg" }), null);
assert.equal(wallpaperArgsError({ image: "https://example.com/a.png" }), null);
assert.match(wallpaperArgsError({}), /exactly one/);
assert.match(wallpaperArgsError({ image: "/a.png", generate: true }), /exactly one/);
assert.match(wallpaperArgsError({ generate: false }), /exactly one/);
assert.match(wallpaperArgsError({ image: "file:///a.png" }), /https/);
assert.match(wallpaperArgsError({ image: "~/a.png" }), /absolute/);
assert.equal(imageKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "png");
assert.equal(imageKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "jpg");
assert.equal(imageKind(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic")])), "heic");
assert.equal(imageKind(Buffer.from("<svg xmlns=")), null);
assert.equal(imageKind(Buffer.from("GIF89a")), null);

// Logo ranking matches the app's LogoFinder.
const { logoRank, findLogo } = await import("../project.js");
assert.equal(logoRank("README.md"), null);
assert.equal(logoRank("public/og-image.png"), null);
assert.equal(logoRank("tests/fixtures/logo.png"), null);
assert.ok(logoRank("site/public/logo.svg") > logoRank("site/public/icon-512.png"));
assert.ok(logoRank("public/logo.svg") > logoRank("public/logo.png"));
assert.ok(logoRank("public/icon-512.png") > logoRank("public/icon-512-maskable.png"));
assert.ok(logoRank("App/Assets.xcassets/AppIcon.appiconset/icon_1024.png") !== null);
const repo = fileURLToPath(new URL("../..", import.meta.url));
// Only inside the Spacepal monorepo; the public spacepal-mcp repo has no site/ folder.
if (existsSync(join(repo, "site/public/logo.svg"))) assert.match((await findLogo(repo)) ?? "", /site\/public\/logo\.svg$/);

console.log(`ok: ${tools.length} tools`);

// sync_space: what it would change on a desktop, without Spacepal.
const { isUnnamed, mainFolder, ownProjectHint, projectRoot, syncPlan } = await import("../sync.js");
const { inspectProject } = await import("../project.js");
const { mkdir, mkdtemp, rm, writeFile } = await import("node:fs/promises");
const { tmpdir } = await import("node:os");
const info = { name: "Northwind Coffee", description: "Shop for a coffee roaster", symbol: "cart", color: "#C2410C", logo: "/p/logo.svg" };
const fresh = { name: "Desktop 3", hasCustomName: false, symbol: "", number: 3 };
assert.deepEqual(syncPlan(fresh, info), { logo: "/p/logo.svg", name: "Northwind Coffee", note: "Shop for a coffee roaster" });
assert.deepEqual(syncPlan(fresh, { ...info, logo: null }), { color: "#C2410C", symbol: "cart", name: "Northwind Coffee", note: "Shop for a coffee roaster" });
assert.deepEqual(syncPlan({ ...fresh, name: "Client B", hasCustomName: true }, info), { logo: "/p/logo.svg" }, "a name somebody chose stays, and so does the empty note");
assert.deepEqual(syncPlan({ ...fresh, name: "Client B", hasCustomName: true, color: "#111111" }, { ...info, logo: null }), {}, "nothing found: nothing changes");
assert.deepEqual(syncPlan({ ...fresh, note: "mine" }, info), { logo: "/p/logo.svg", name: "Northwind Coffee" });
assert.deepEqual(syncPlan(fresh, info, { taken: ["northwind coffee"] }), { logo: "/p/logo.svg", nameTaken: "Northwind Coffee", note: "Shop for a coffee roaster" });
assert.deepEqual(syncPlan(fresh, null, { logo: "/given.png" }), { logo: "/given.png" });
// A desktop whose folder Spacepal does not know: the answer says what the agent's own folder holds.
assert.match(ownProjectHint("/p", info), /^The folder you work in, \/p, is the project "Northwind Coffee" with the logo \/p\/logo\.svg\. .*sync_space with space and logo "\/p\/logo\.svg".*set_space_note with "Shop for a coffee roaster"\.$/);
assert.match(ownProjectHint("/p", { ...info, logo: null, description: null }), /project "Northwind Coffee"\. If .* its: and when it has no name or note yet, rename_space with "Northwind Coffee" and symbol "cart", set_space_note\.$/);
assert.equal(ownProjectHint("/p", info, ["/q", "/p"]), null, "a desktop has it already");
assert.equal(ownProjectHint(null, info), null);
assert.equal(ownProjectHint("/p", null), null);
assert.ok(isUnnamed({ name: "Desktop 12" }) && !isUnnamed({ name: "Desktop publishing" }), "older Spacepal versions do not say whether a name was chosen");
assert.equal(mainFolder(["/a", "/b", "/b", null]), "/b");
assert.equal(mainFolder(["/a", "/b"]), "/a");
assert.equal(mainFolder([]), null);

const home = await mkdtemp(join(tmpdir(), "spacepal-mcp-"));
try {
  await mkdir(join(home, "code/shop/.git"), { recursive: true });
  await mkdir(join(home, "code/shop/src/ui"), { recursive: true });
  await mkdir(join(home, "code/plain"), { recursive: true });
  await mkdir(join(home, "code/notes"), { recursive: true });
  await mkdir(join(home, "Downloads"), { recursive: true });
  await mkdir(join(home, ".git"));                                      // dotfiles kept in the home folder are no project
  await writeFile(join(home, "code/plain/package.json"), "{}");
  await writeFile(join(home, "Downloads/index.html"), "");
  await writeFile(join(home, "code/shop/README.md"), "# Getting Started with Create React App\n");
  await writeFile(join(home, "code/plain/README.md"), "# Plain Shop\n");
  assert.equal(await projectRoot(join(home, "code/shop/src/ui"), home), join(home, "code/shop"));
  assert.equal(await projectRoot(join(home, "code/plain"), home), join(home, "code/plain"));
  for (const no of ["code/notes", "Downloads", "code", ""]) assert.equal(await projectRoot(join(home, no), home), null, `${no || "home"} is no project`);
  assert.equal(await projectRoot("/", home), null);
  assert.equal((await inspectProject(join(home, "code/shop"))).name, "shop", "a starter kit's title is not the project's name");
  assert.equal((await inspectProject(join(home, "code/plain"))).name, "Plain Shop");
} finally {
  await rm(home, { recursive: true, force: true });
}
console.log("ok");
