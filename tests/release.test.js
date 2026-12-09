import { describe, expect, it } from "vitest";
import { changelogSection, nextVersion, releaseChangelog } from "../scripts/release.mjs";

const changelog = "# Changelog\n\n## [Unreleased]\n\n### Opravené\n\n- Fix A\n\n## [1.4.0] — 2026-11-11\n\n- Old\n";

describe("release script", () => {
  it("computes the next version", () => {
    expect(nextVersion("1.4.0", "patch")).toBe("1.4.1");
    expect(nextVersion("1.4.3", "minor")).toBe("1.5.0");
    expect(nextVersion("1.4.3", "major")).toBe("2.0.0");
    expect(nextVersion("1.4.3", "1.6.0")).toBe("1.6.0");
    expect(() => nextVersion("1.4.3", "next")).toThrow();
  });
  it("turns [Unreleased] into a dated section and keeps an empty [Unreleased]", () => {
    const released = releaseChangelog(changelog, "1.5.0", "2026-12-09");
    expect(released).toContain("## [Unreleased]\n\n## [1.5.0] — 2026-12-09\n\n### Opravené");
    expect(changelogSection(released, "1.5.0")).toBe("### Opravené\n\n- Fix A");
    expect(changelogSection(released, "Unreleased")).toBe("");
    expect(() => releaseChangelog(released, "1.5.1", "2026-12-09")).toThrow("empty");
    expect(() => releaseChangelog(changelog, "1.4.0", "2026-12-09")).toThrow("already");
  });
  it("prints release notes for a version", () => {
    expect(changelogSection(changelog, "1.4.0")).toBe("- Old");
    expect(changelogSection(changelog, "9.9.9")).toBeNull();
  });
});
