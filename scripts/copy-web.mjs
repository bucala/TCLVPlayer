import { cp, mkdir, copyFile, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";
import { createBridgePackage, bridgePackageFiles } from "./bridge-package.mjs";
import { createBridgeInstaller } from "./bridge-installer.mjs";

const browserBuild = process.argv.includes("--vercel");
const outDir = join("dist", browserBuild ? "vercel" : "web");
const files = [
  ["index.html", "index.html"],
  ["styles.css", "styles.css"],
  ["app.js", "app.js"],
  ["favicon.svg", "favicon.svg"],
 ];

await rm(outDir, { recursive: true, force: true });

// Build provenance shown in Settings: version · short commit · date.
const { execFileSync } = await import("node:child_process");
const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
let commit = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "").slice(0, 7);
if (!commit) { try { commit = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" }).trim(); } catch { commit = ""; } }
const buildStamp = [version, /^[0-9a-f]{7}$/.test(commit) ? commit : "", new Date().toISOString().slice(0, 10)].filter(Boolean).join(" · ");

for (const [source, target] of files) {
  const destination = join(outDir, target);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}
{
  const indexPath = join(outDir, "index.html"), html = await readFile(indexPath, "utf8");
  if (!html.includes('<meta name="tclv-build" content="dev" />')) throw new Error("Missing build stamp placeholder");
  await writeFile(indexPath, html.replace('<meta name="tclv-build" content="dev" />', `<meta name="tclv-build" content="${buildStamp}" />`));
}

for (const name of ['LICENSE', 'THIRDPARTY.md']) await copyFile(new URL('../' + name, import.meta.url), join(outDir, name));
for (const file of ['i18n.js', 'playback.js', 'parsers.js', 'epg.js', 'storage.js', 'backup.js', 'epg-worker.js', 'android-player.js']) {
  await mkdir(join(outDir, 'lib'), { recursive: true });
  await copyFile(new URL('../lib/' + file, import.meta.url), join(outDir, 'lib', file));
}
// SAX 2 has no classic-script distribution, but the XMLTV worker uses importScripts.
const saxDir = join(outDir, "vendor", "sax");
await mkdir(saxDir, { recursive: true });
const saxBundle = await rolldown({ input: fileURLToPath(import.meta.resolve("sax")), platform: "browser", logLevel: "warn" });
try {
  await saxBundle.write({ file: join(saxDir, "sax.js"), format: "iife", exports: "named", name: "sax", minify: true });
} finally {
  await saxBundle.close();
}

const vendorCopies = [
  // The core build: the app attaches hls.js itself, so Video.js's own HLS engine (VHS) is dead weight.
  ["node_modules/video.js/dist/alt/video.core.min.js", "vendor/video.js/video.core.min.js"],
  ["node_modules/video.js/dist/video-js.min.css", "vendor/video.js/video-js.min.css"],
  ["node_modules/artplayer/dist/artplayer.js", "vendor/artplayer/artplayer.js"],
  ["node_modules/hls.js/dist/hls.min.js", "vendor/hls.js/hls.min.js"],
  ["node_modules/mpegts.js/dist/mpegts.js", "vendor/mpegts.js/mpegts.js"],
  ["node_modules/flv.js/dist/flv.min.js", "vendor/flv.js/flv.min.js"],
  ["node_modules/jquery/dist/jquery.min.js", "vendor/jquery/jquery.min.js"],
  ["node_modules/jplayer/dist/jplayer/jquery.jplayer.min.js", "vendor/jplayer/jquery.jplayer.min.js"],
];

for (const [source, target] of vendorCopies) {
  const destination = join(outDir, target);
  await mkdir(dirname(destination), { recursive: true });
  // Every runtime asset is bundled; a missing dependency must fail the build.
  await cp(new URL('../' + source, import.meta.url), destination, { force: true });
}

for (const name of ['video.js', 'artplayer', 'hls.js', 'mpegts.js', 'flv.js', 'jquery', 'jplayer', 'sax']) {
  const folder = new URL('../node_modules/' + name + '/', import.meta.url);
  for (const file of await readdir(folder)) if (/licen[cs]e|^notice|^copying/i.test(file)) {
    const destination = join(outDir, 'vendor', 'licenses', name, file);
    await mkdir(dirname(destination), { recursive: true }); await cp(new URL(file, folder), destination);
  }
}

if (browserBuild) {
  for (const file of ["bridge-client.js", "bridge-player.js", "bridge.css"]) {
    await copyFile(join("web", file), join(outDir, file));
  }
  // Opt-in software H.265 for browsers without an H.265 decoder. The plugin
  // ships as ES modules; the page loads classic same-origin scripts only.
  const hevcDir = join(outDir, "vendor", "hevcjs");
  await mkdir(hevcDir, { recursive: true });
  const bundle = await rolldown({ input: fileURLToPath(new URL("./hevc-support-entry.mjs", import.meta.url)), platform: "browser", logLevel: "warn" });
  await bundle.write({ file: join(hevcDir, "hevc-support.js"), format: "iife", name: "TCLVHevc", minify: true });
  await bundle.close();
  for (const [source, target] of [["transcode-worker.js", "transcode-worker.js"], ["wasm/hevc-decode.js", "hevc-decode.js"], ["wasm/hevc-decode.wasm", "hevc-decode.wasm"]]) {
    await cp(new URL("../node_modules/@hevcjs/core/dist/" + source, import.meta.url), join(hevcDir, target));
  }
  for (const name of ["@hevcjs/hlsjs-plugin", "@hevcjs/core", "mp4box"]) {
    const destination = join(outDir, "vendor", "licenses", name, "LICENSE");
    await mkdir(dirname(destination), { recursive: true });
    await cp(new URL("../node_modules/" + name + "/LICENSE", import.meta.url), destination);
  }
  const hostNames = [
    "state", "dom", "translations", "safeGet", "safeSet", "t", "detectLocalProxy", "detectCorsProxySync",
    "canProxyStreams", "needsProxy", "isBlockedWebStream", "getStreamType", "playChannel", "playInSlot1",
    "destroySlot1", "fetchWebSource", "translateUi", "setStreamStatus", "stopInternalPlayers", "showMessage",
    "ensureVideoJs", "ensureArtPlayer", "ensureJPlayer", "ensureMpegts", "ensureFlvJs", "ensureHls",
    "openSettings", "isMixedContent", "decodeWebSourceResponse",
  ];
  const host = hostNames.map(name => `get ${name}() { return ${name}; }, set ${name}(value) { ${name} = value; }`).join(",\n");
  const app = await readFile("app.js", "utf8");
  if (!/init\(\);\s*$/.test(app)) throw new Error("Cannot attach browser-only bridge before init");
  // Versioned vendor URLs can be cached for a year (vercel.json); the version
  // changes with each dependency update, so browsers never keep a stale copy.
  const versions = {};
  for (const name of ["video.js", "artplayer", "hls.js", "mpegts.js", "flv.js", "jquery", "jplayer"]) {
    versions[name] = JSON.parse(await readFile(new URL("../node_modules/" + name + "/package.json", import.meta.url), "utf8")).version;
  }
  const versioned = app.replace(/'\.\/vendor\/([^/']+)\/([^']+)'/g, (match, folder, file) => versions[folder] ? `'./vendor/${folder}/${file}?v=${versions[folder]}'` : match);
  const browserApp = versioned.replace(/init\(\);\s*$/, `window.TCLVWebPlayer({\n${host}\n});\ninit();\n`);
  // Minified for the web only; top-level names stay global (the bridge and tests use them).
  const { minifySync } = await import("rolldown/experimental");
  const minified = process.argv.includes("--no-minify") ? { code: browserApp, errors: [] } : minifySync("app.js", browserApp, { module: false, compress: true, mangle: { toplevel: false } });
  if (minified.errors?.length) throw new Error("Could not minify app.js: " + minified.errors.map(error => error.message).join("; "));
  await writeFile(join(outDir, "app.js"), minified.code);
  const html = (await readFile("index.html", "utf8")).replace('<meta name="tclv-build" content="dev" />', `<meta name="tclv-build" content="${buildStamp}" />`);
  // WebAssembly compilation needs its own grant; the native builds keep the stricter policy.
  if (!html.includes("script-src 'self';")) throw new Error("Cannot allow WebAssembly in the browser build policy");
  await writeFile(join(outDir, "index.html"), html
    .replace("script-src 'self';", "script-src 'self' 'wasm-unsafe-eval';")
    .replace('<link rel="stylesheet" href="./styles.css" />', '<link rel="stylesheet" href="./styles.css" />\n    <link rel="stylesheet" href="./bridge.css" />')
    .replace('<script src="./app.js"></script>', '<script src="./bridge-client.js"></script>\n    <script src="./bridge-player.js"></script>\n    <script src="./app.js"></script>'));
  // Tests can omit the large download; the normal Vercel build is self-contained.
  const runtime = !process.argv.includes("--source-bridge");
  const bridgeFiles = await bridgePackageFiles({ runtime });
  await createBridgePackage(join(outDir, "downloads", "TCLV-Bridge.zip"), { files: bridgeFiles });
  if (runtime && !process.argv.includes("--no-bridge-installer")) {
    await createBridgeInstaller(join(outDir, "downloads", "TCLV-Bridge-Setup.exe"), { files: bridgeFiles });
  }
}
