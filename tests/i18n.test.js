import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const start = app.indexOf("const translations = {");
const end = app.indexOf("\n};", start) + 2;
const translations = vm.runInNewContext(app.slice(start, end).replace("const translations =", "(") + ")");

describe("translations", () => {
  it("has the same keys in Slovak and English", () => {
    expect(Object.keys(translations.sk).sort()).toEqual(Object.keys(translations.en).sort());
  });
  it("defines every key used by index.html and t() calls", () => {
    const keys = new Set(Object.keys(translations.en));
    const used = new Set([
      ...[...html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)].map(m => m[1]),
      ...[...app.matchAll(/\bt\('([A-Za-z0-9]+)'\)/g)].map(m => m[1]),
    ]);
    expect([...used].filter(key => !keys.has(key))).toEqual([]);
  });
  it("keeps Slovak labels translated instead of hard-coded in markup", () => {
    for (const match of html.matchAll(/<[^>]*\baria-label="([^"]*[áäčďéíľňóôšťúýž][^"]*)"[^>]*>/gi)) {
      expect(match[0], match[1]).toMatch(/data-i18n-aria=/);
    }
  });
});
