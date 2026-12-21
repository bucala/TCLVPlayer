/* global Event, EventTarget */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
const playback = createRequire(import.meta.url)("../lib/playback.js");

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
function section(first, last) {
  const start = source.indexOf(first), end = source.indexOf(last, start);
  if (start < 0 || end < 0) throw new Error("Missing runtime section");
  return source.slice(start, end);
}

describe("reused locale time formatters", () => {
  it("keeps both languages correct with only one formatter per locale", () => {
    const constructor = vi.fn(function(...args) { return new Intl.DateTimeFormat(...args); });
    const state = { language: "sk" };
    const context = vm.createContext({ state, Intl: { DateTimeFormat: constructor } });
    vm.runInContext(section("const timeFormatters =", "function floorToHalfHour("), context);
    const date = new Date("2026-11-11T13:05:00Z");
    for (const language of ["sk", "en", "sk"]) {
      state.language = language;
      const expected = new Intl.DateTimeFormat(language === "sk" ? "sk-SK" : "en-US", { hour: "2-digit", minute: "2-digit" }).format(date);
      for (let i = 0; i < 1000; i++) expect(context.formatTime(date)).toBe(expected);
    }
    expect(constructor).toHaveBeenCalledTimes(2);
  });
});

describe("video status event lifecycle", () => {
  function runtime() {
    const state = { selectedChannelId: "one" }, status = vi.fn(), native = vi.fn();
    const context = vm.createContext({ state, setStreamStatus: status, syncAndroidPlaybackActive: native, AbortController });
    vm.runInContext(section("const videoStatusBindings =", "function togglePip("), context);
    const video = new EventTarget();
    video.error = null;
    video.currentTime = 1;
    return { state, status, native, video, bind: context.bindVideoStatusEvents };
  }
  it("does not accumulate callbacks while repeatedly switching the same channel", () => {
    const { video, status, bind } = runtime();
    for (let i = 0; i < 1000; i++) bind(video, "one");
    video.dispatchEvent(new Event("playing"));
    expect(status).toHaveBeenCalledExactlyOnceWith("one", "ok");
    video.error = { code: 4 };
    video.dispatchEvent(new Event("error"));
    expect(status).toHaveBeenCalledTimes(2);
    expect(status).toHaveBeenLastCalledWith("one", "error");
  });
  it("ignores a queued old-source error after load clears MediaError, but keeps the new error handler", () => {
    const { video, status, native, bind } = runtime();
    bind(video, "one");
    video.dispatchEvent(new Event("error"));
    expect(status).not.toHaveBeenCalled();
    expect(native).not.toHaveBeenCalled();
    video.error = { code: 4 };
    video.dispatchEvent(new Event("error"));
    expect(status).toHaveBeenCalledExactlyOnceWith("one", "error");
    expect(native).toHaveBeenCalledWith(false);
  });
  it("replaces old-channel listeners and does not accept a result for an unselected channel", () => {
    const { video, state, status, bind } = runtime();
    bind(video, "old");
    bind(video, "one");
    video.dispatchEvent(new Event("canplay"));
    expect(status).toHaveBeenCalledExactlyOnceWith("one", "ok");
    state.selectedChannelId = "different";
    video.error = { code: 4 };
    video.dispatchEvent(new Event("error"));
    expect(status).toHaveBeenCalledTimes(1);
  });
});

it("updates channel status without treating a channel ID as a CSS selector", () => {
  const id = 'channel["odd"]';
  const dot = {};
  const card = { dataset: { channelId: id }, querySelector: () => dot };
  const context = vm.createContext({
    state: { streamStatus: { [id]: "ok" } },
    dom: { channelGrid: { querySelectorAll: () => [card] } },
  });
  vm.runInContext(section("function updateChannelStatusDot(", "function syncAndroidPlaybackActive("), context);
  expect(() => context.updateChannelStatusDot(id)).not.toThrow();
  expect(dot.className).toBe("status-dot ok");
});

describe("ArtPlayer formats that need MSE", () => {
  function runtime(type) {
    const created = [], players = [];
    const state = { selectedChannelId: "one", artPlayer: null, mpegtsPlayer: null };
    class Artplayer {
      constructor(options) { this.options = options; this.handlers = new Map(); created.push(this); }
      on(name, callback) { this.handlers.set(name, callback); }
      destroy() {}
    }
    const mpegts = {
      Events: { ERROR: "error" },
      isSupported: () => true,
      createPlayer: vi.fn(config => {
        const player = { config, handlers: new Map(), on(name, callback) { this.handlers.set(name, callback); }, attachMediaElement: vi.fn(), load: vi.fn() };
        players.push(player);
        return player;
      }),
    };
    const status = vi.fn(), destroyHls = vi.fn(), ensureMpegts = vi.fn(), stopInternalPlayers = vi.fn();
    const context = vm.createContext({
      state, window: { Artplayer, mpegts, Hls: { isSupported: () => true } },
      dom: { video: { pause: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(), style: {} }, artPlayerHost: { style: {} } },
      getStreamType: () => type, streamUrl: url => url, showMessage: vi.fn(), t: key => key,
      stopVideoJs: vi.fn(), stopInternalPlayers, toggleStageFullscreen: vi.fn(), STAGE_FULLSCREEN_ICON: '<svg></svg>', audioLevel: { volume: 0.4, muted: true }, applyAudioLevel: vi.fn(), rememberAudioLevel: vi.fn(), ensureArtPlayer: vi.fn(), ensureHls: vi.fn(), ensureMpegts, destroyHls, setStreamStatus: status,
    });
    vm.runInContext(section("async function playArtPlayer(", "function setPlayerActive("), context);
    return { context, created, players, mpegts, state, status, destroyHls, ensureMpegts, stopInternalPlayers };
  }
  it.each([["ts", "mpegts"], ["flv", "flv"]])("plays %s through mpegts.js instead of the native video element", async (type, library) => {
    const { context, created, players, state, status, destroyHls, ensureMpegts, stopInternalPlayers } = runtime(type);
    await context.playArtPlayer({ id: "one", url: "/api/stream?url=x" });
    // Switching to ArtPlayer must stop hls.js, jPlayer, the native Android player and VLC/mpv.
    expect(stopInternalPlayers).toHaveBeenCalled();
    expect(ensureMpegts).toHaveBeenCalled();
    const art = created[0].options;
    expect(art.type).toBe("mpegts");
    const video = {};
    art.customType.mpegts(video, art.url);
    expect(destroyHls).toHaveBeenCalled();
    expect(players[0].config).toEqual({ type: library, isLive: true, url: "/api/stream?url=x" });
    expect(players[0].attachMediaElement).toHaveBeenCalledWith(video);
    expect(players[0].load).toHaveBeenCalled();
    expect(state.mpegtsPlayer).toBe(players[0]);
    players[0].handlers.get("error")();
    expect(status).toHaveBeenCalledWith("one", "error");
  });
  it("leaves formats the browser plays itself to ArtPlayer", async () => {
    const { context, created, ensureMpegts } = runtime("mp4");
    await context.playArtPlayer({ id: "one", url: "https://provider.example/movie.mp4" });
    expect(ensureMpegts).not.toHaveBeenCalled();
    expect(created[0].options.type).toBe("");
    // ArtPlayer 5.4 rejects an undefined customType; plain formats get an empty object.
    expect(created[0].options.customType).toEqual({});
  });
  it("routes ArtPlayer's fullscreen to the player stage so channel changes keep it", async () => {
    const { context, created } = runtime("hls");
    await context.playArtPlayer({ id: "one", url: "https://provider.example/live.m3u8" });
    const options = created[0].options;
    expect(options.fullscreen).toBe(false);
    expect(options.fullscreenWeb).toBe(false);
    // A channel change keeps the volume the user chose.
    expect(options).toMatchObject({ volume: 0.4, muted: true });
    const control = options.controls.find(item => item.name === "stage-fullscreen");
    control.click();
    expect(context.toggleStageFullscreen).toHaveBeenCalledOnce();
    created[0].handlers.get("dblclick")();
    expect(context.toggleStageFullscreen).toHaveBeenCalledTimes(2);
  });
});

describe("catch-up URLs", () => {
  const context = playback;
  const start = new Date(2026, 11, 8, 20, 5, 0);
  const now = start.getTime() + 3600 * 1000;
  const utc = Math.floor(start.getTime() / 1000);
  const build = (channel, duration = 30) => context.buildCatchupUrl(channel, start, duration, now);
  it("appends catchup-source to the channel URL in append mode", () => {
    expect(build({ url: "http://tv.example/live/1.m3u8?token=a", catchup: "append", catchupSource: "?utc={utc}&lutc={lutc}" }))
      .toBe(`http://tv.example/live/1.m3u8?token=a&utc=${utc}&lutc=${utc + 3600}`);
  });
  it("adds utc/lutc in shift mode and fills date tokens", () => {
    expect(build({ url: "http://tv.example/live/1.ts", catchup: "shift" })).toBe(`http://tv.example/live/1.ts?utc=${utc}&lutc=${utc + 3600}`);
    expect(build({ url: "http://tv.example/1.ts", catchup: "default", catchupSource: "http://arc.example/{Y}{m}{d}/{H}{M}.ts?o=${offset}" }))
      .toBe("http://arc.example/20261208/2005.ts?o=3600");
  });
  it("keeps the Xtream timeshift mapping and refuses non-stream protocols", () => {
    expect(build({ url: "http://xt.example/live/user/pass/42.ts" })).toBe("http://xt.example/timeshift/user/pass/30/2026-12-08:20-05/42.ts");
    expect(build({ url: "http://tv.example/1.ts", catchupSource: "javascript:alert(1)//{utc}" })).toBeNull();
    expect(build({ url: "http://tv.example/1.ts", catchupSource: "/relative?utc={utc}" })).toBeNull();
  });
});

describe("native Android stream type", () => {
  const context = playback;
  it("forces HLS only for real playlists and lets Media3 sniff extensionless URLs", () => {
    expect(context.nativeStreamType("http://xt.example:8080/user/pass/1234")).toBe("unknown");
    expect(context.nativeStreamType("http://xt.example/live/user/pass/1234.m3u8")).toBe("hls");
    expect(context.nativeStreamType("http://cdn.example/play?id=4&output=m3u8")).toBe("hls");
    expect(context.nativeStreamType("http://cdn.example/live.ts")).toBe("ts");
    expect(context.nativeStreamType("not a url")).toBe("unknown");
  });
});

describe("channel numbers", () => {
  const run = channels => {
    const context = vm.createContext({ state: { channels } });
    vm.runInContext(section("function channelNumberOf(", "let digitBuffer"), context);
    return context;
  };
  it("uses tvg-chno when the playlist provides numbers", () => {
    const c = run([{ id: "a", number: 101 }, { id: "b", number: 7 }]);
    expect(c.channelByNumber(7).id).toBe("b");
    expect(c.channelByNumber(1)).toBeNull();
    expect(c.channelNumberOf(c.state.channels[0])).toBe(101);
  });
  it("falls back to the playlist position", () => {
    const c = run([{ id: "a", number: 0 }, { id: "b", number: 0 }]);
    expect(c.channelByNumber(2).id).toBe("b");
    expect(c.channelByNumber(3)).toBeNull();
    expect(c.channelNumberOf(c.state.channels[1])).toBe(2);
  });
});

describe("stall watchdog", () => {
  function runtime() {
    const video = { paused: false, ended: false, seeking: false, currentTime: 10, currentSrc: "blob:x", style: {} };
    const channel = { id: "one", url: "http://tv.example/1.m3u8" };
    const context = vm.createContext({
      dom: { video }, document: { hidden: false }, state: { selectedChannelId: "one", hls: null, mpegtsPlayer: null },
      window: { clearInterval: () => {} }, setInterval: () => 1, showMessage: vi.fn(), t: key => key, playChannel: vi.fn(), safeGet: (key, fallback) => fallback,
    });
    vm.runInContext(section("const stallRecovery =", "async function playChannel("), context);
    context.startStallWatchdog(channel);
    return { context, video, channel };
  }
  it("restarts a frozen live picture after 8 s, at most three times", () => {
    const { context, video, channel } = runtime();
    let now = 0;
    const tick = () => { now += 2000; context.checkStall(now); };
    tick(); // records the position
    for (let i = 0; i < 40; i++) tick();
    expect(context.playChannel).toHaveBeenCalledTimes(3);
    expect(context.playChannel).toHaveBeenCalledWith(channel, { keepRecovery: true });
    video.paused = true; context.playChannel.mockClear();
    for (let i = 0; i < 10; i++) tick();
    expect(context.playChannel).not.toHaveBeenCalled();
  });
  it("does nothing while the picture moves or after another channel is selected", () => {
    const { context, video } = runtime();
    for (let now = 2000; now < 30000; now += 2000) { video.currentTime += 2; context.checkStall(now); }
    context.state.selectedChannelId = "two";
    for (let now = 30000; now < 60000; now += 2000) context.checkStall(now);
    expect(context.playChannel).not.toHaveBeenCalled();
  });
});

describe("voice channel search", () => {
  const channels = [{ id: "jojo", name: "JOJ HD", number: 0 }, { id: "markiza", name: "Markíza", number: 0 }, { id: "markiza-krimi", name: "Markíza Krimi", number: 0 }, { id: "ct24", name: "ČT24", number: 0 }];
  const context = vm.createContext({ state: { channels, selectedChannelId: "ct24" } });
  context.normalizeChannelName = playback.normalizeChannelName;
  vm.runInContext(section("function channelNumberOf(", "let digitBuffer") + section("function searchChannel(", "// Favourite channels in the Google TV"), context);
  context.selectedChannel = () => channels[3];
  it("finds a channel by spoken name, ignoring accents and HD suffixes", () => {
    expect(context.searchChannel("markiza").id).toBe("markiza");
    expect(context.searchChannel("Markíza krimi").id).toBe("markiza-krimi");
    expect(context.searchChannel("joj").id).toBe("jojo");
    expect(context.searchChannel("ct 24").id).toBe("ct24");
    expect(context.searchChannel("discovery")).toBeNull();
    expect(context.searchChannel("2").id).toBe("markiza");
    expect(context.searchChannel("").id).toBe("ct24");
  });
});

describe("update notice", () => {
  function runtime({ installed = "1.4.0", latest = "v1.5.0", url = "https://github.com/bucala/TCLVPlayer/releases/tag/v1.5.0", store = {} } = {}) {
    const opened = [], messages = [];
    const appended = [];
    const element = () => ({ append: (...nodes) => appended.push(...nodes), addEventListener(type, fn) { this.click = fn; } });
    const context = vm.createContext({
      document: { querySelector: () => ({ content: installed + " · abc1234 · 2026-12-09" }), createElement: element },
      window: { TCLVNative: { openReleasePage: async page => opened.push(page) } },
      safeGet: (key, fallback) => key in store ? store[key] : fallback, safeSet: (key, value) => { store[key] = value; },
      fetch: vi.fn(async () => ({ ok: true, json: async () => ({ tag_name: latest, html_url: url }) })),
      showMessage: text => messages.push(text), hideMessage: vi.fn(), t: key => key, dom: { playerMessage: element() },
      Promise, globalThis: {}, compareVersions: playback.compareVersions,
    });
    vm.runInContext(section("const RELEASES_URL =", "// Favourite channels in the Google TV"), context);
    return { context, opened, messages, appended, store };
  }
  it("compares semantic versions", () => {
    const { context } = runtime();
    expect(context.compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(context.compareVersions("v1.4.0", "1.4.0")).toBe(0);
    expect(context.compareVersions("1.4.0", "2.0.0")).toBe(-1);
  });
  it("offers a newer release once a day and opens only the project's release page", async () => {
    const { context, opened, messages, appended, store } = runtime();
    await context.checkForUpdate();
    expect(messages).toEqual(["updateAvailable 1.5.0"]);
    await appended[0].click();
    expect(opened).toEqual(["https://github.com/bucala/TCLVPlayer/releases/tag/v1.5.0"]);
    await context.checkForUpdate();
    expect(context.fetch).toHaveBeenCalledTimes(1);
    expect(Number(store["tclv.updateCheckedAt"])).toBeGreaterThan(0);
  });
  it("stays silent when current, disabled, or the link points elsewhere", async () => {
    const same = runtime({ latest: "v1.4.0" }); await same.context.checkForUpdate(); expect(same.messages).toEqual([]);
    const off = runtime({ store: { "tclv.updateCheck": "false" } }); await off.context.checkForUpdate(); expect(off.context.fetch).not.toHaveBeenCalled();
    const odd = runtime({ url: "https://evil.example/x" }); await odd.context.checkForUpdate(); await odd.appended[0].click();
    expect(odd.opened).toEqual(["https://github.com/bucala/TCLVPlayer/releases/latest"]);
  });
});
