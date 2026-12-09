// Prepares a release: bumps the version, turns CHANGELOG [Unreleased] into a dated
// section and opens a new empty [Unreleased]. It does not commit, tag or push.
//   npm run release -- patch|minor|major|x.y.z [--dry-run]
//   node scripts/release.mjs --notes x.y.z   (prints that version's CHANGELOG section)
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const args = process.argv.slice(2);

export function changelogSection(changelog, version) {
  const lines = changelog.split("\n");
  const start = lines.findIndex(line => line.startsWith(`## [${version}]`));
  if (start < 0) return null;
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## ["));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

export function nextVersion(current, bump) {
  if (/^\d+\.\d+\.\d+$/.test(bump)) return bump;
  const [major, minor, patch] = current.split(".").map(Number);
  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  if (bump === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error("Use patch, minor, major or an explicit x.y.z version.");
}

export function releaseChangelog(changelog, version, date) {
  if (!changelog.includes("## [Unreleased]")) throw new Error("CHANGELOG.md has no [Unreleased] section.");
  if (changelog.includes(`## [${version}]`)) throw new Error(`CHANGELOG.md already has ${version}.`);
  if (!changelogSection(changelog, "Unreleased")) throw new Error("[Unreleased] is empty; nothing to release.");
  return changelog.replace("## [Unreleased]", `## [Unreleased]\n\n## [${version}] — ${date}`);
}

async function main() {
  if (args[0] === "--notes") {
    const section = changelogSection(await readFile(new URL("CHANGELOG.md", root), "utf8"), args[1]);
    if (section === null) throw new Error(`CHANGELOG.md has no section for ${args[1]}.`);
    process.stdout.write(section + "\n");
    return;
  }
  const dryRun = args.includes("--dry-run");
  const bump = args.find(arg => !arg.startsWith("--"));
  const pkgUrl = new URL("package.json", root), lockUrl = new URL("package-lock.json", root), changelogUrl = new URL("CHANGELOG.md", root);
  const pkg = JSON.parse(await readFile(pkgUrl, "utf8"));
  const version = nextVersion(pkg.version, bump);
  const date = new Date().toISOString().slice(0, 10);
  const changelog = releaseChangelog(await readFile(changelogUrl, "utf8"), version, date);
  const lock = JSON.parse(await readFile(lockUrl, "utf8"));
  lock.version = version; if (lock.packages?.[""]) lock.packages[""].version = version;
  pkg.version = version;
  if (!dryRun) {
    await writeFile(pkgUrl, JSON.stringify(pkg, null, 2) + "\n");
    await writeFile(lockUrl, JSON.stringify(lock, null, 2) + "\n");
    await writeFile(changelogUrl, changelog);
  }
  console.log(`${dryRun ? "Would prepare" : "Prepared"} ${version} (${date}). Next: review, commit, then tag v${version} and push the tag.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
