"use strict";
// User sources stay in this device storage; only explicit file exports leave the app.

function sanitizeLogoUrl(url) { return globalThis.TCLVParsers.sanitizeLogoUrl(url); }
function safeGet(key, fallback = null) { try { return localStorage.getItem(key) !== null ? localStorage.getItem(key) : fallback; } catch { return fallback; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch {} }

function safeSetJson(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }

function exportableSourceRecord(item) {
  const record = { id: item.id, name: item.name, source: item.source, type: item.type, origin: item.origin, active: item.active };
  if (typeof item.text === 'string') record.text = item.text;
  if (Number.isFinite(item.fetchedAt)) record.fetchedAt = item.fetchedAt;
  return record;
}

// Strings live in lib/i18n.js (loaded before this script).
const translations = globalThis.TCLVI18n.translations;

function migrateStoredSources(key, fallback) {
  var raw;
  try { raw = localStorage.getItem(key); } catch { return fallback; }
  if (!raw) return fallback;
  try {
    var arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return fallback; arr = arr.filter(item => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string');
    var cleaned = false;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].origin === 'xtream') arr[i].origin = 'network';
      if (arr[i].origin === 'local') continue;
      if (arr[i].text && arr[i].text.length > 1000) { delete arr[i].text; cleaned = true; }
    }
    if (cleaned) { try { localStorage.setItem(key, JSON.stringify(arr)); } catch { localStorage.removeItem(key); } }
    return arr;
  } catch { localStorage.removeItem(key); return fallback; }
}

var LOCAL_PROXY_PORTS = [3939, 3940, 3941];
function detectCorsProxySync() {
  var platform = getPlatform();
  if (platform === 'electron' || platform === 'android' || platform === 'web-http') return '';
  if (platform === 'web-https') return safeGet("tclv.corsProxy", '');
  return safeGet("tclv.corsProxy", "");
}
async function detectLocalProxy() {
  if (getPlatform() !== 'web-https' || safeGet('tclv.corsProxy', null) === '') return;
  var configured = state.corsProxy;
  if (configured && !usingVercelProxy() && !canProxyStreams()) return;
  var results = await Promise.all(LOCAL_PROXY_PORTS.map(async function(port) {
    var base = 'http://127.0.0.1:' + port;
    var ctrl = new AbortController();
    var timer = setTimeout(function() { ctrl.abort(); }, 750);
    try {
      var resp = await fetch(base + '/ping', { signal: ctrl.signal });
      return resp.ok ? base + '/proxy?url=' : '';
    } catch { return ''; }
    finally { clearTimeout(timer); }
  }));
  if (state.corsProxy !== configured) return;
  var localProxy = results.find(Boolean) || '';
  safeSet('tclv.localProxy', localProxy);
  if (!localProxy) return;
  state.corsProxy = localProxy;
  if (dom.corsProxyInput) dom.corsProxyInput.value = localProxy;
  showMessage(t('localProxyFound'));
}

function platformPlayerKey(platform) {
  return 'tclv.player.' + (platform || getPlatform());
}
function fallbackPlayer(platform) {
  if (platform === 'android') return 'native';
  if (platform === 'electron') return 'html5';
  return 'html5';
}
function saveCurrentPlayer() {
  safeSet(platformPlayerKey(), state.player);
}
function platformPlayersSnapshot() {
  return {
    web: safeGet('tclv.player.web-https', safeGet('tclv.player.web-http', 'html5')),
    webHttp: safeGet('tclv.player.web-http', ''),
    webHttps: safeGet('tclv.player.web-https', ''),
    windows: safeGet('tclv.player.electron', 'html5'),
    android: safeGet('tclv.player.android', fallbackPlayer('android'))
  };
}
function safeGetJsonArray(key) { try { const value = JSON.parse(safeGet(key, '[]')); return Array.isArray(value) ? value.filter(item => typeof item === 'string') : []; } catch { return []; } }
function safeGetJsonObject(key) {
  try {
    var value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function defaultPlayer() {
  var platform = getPlatform();
  var saved = safeGet(platformPlayerKey(platform), "");
  if (platform === 'android' && safeGet('tclv.media3Migrated') !== 'true') { if (!saved || ['native', 'html5'].includes(saved)) { saved = 'native'; safeSet(platformPlayerKey(platform), saved); } safeSet('tclv.media3Migrated', 'true'); }
  if (saved) return saved;
  var legacy = safeGet("tclv.player", "");
  if (legacy) { safeSet(platformPlayerKey(platform), legacy); return legacy; }
  return fallbackPlayer(platform);
}
function defaultSidebarMode() {
  var mode = safeGet('tclv.sidebarMode', '');
  if (['full', 'rail', 'hidden'].includes(mode)) return mode;
  return safeGet("tclv.sidebarVisible", "true") === "false" ? "hidden" : "full";
}
const state = {
  language: safeGet("tclv.language", "sk"), channels: [], epg: new Map(), selectedChannelId: null, player: defaultPlayer(), overlayTimer: 0, videoJsPlayer: null, artPlayer: null, hls: null, mpegtsPlayer: null, flvPlayer: null, jPlayerReady: false,
  corsProxy: "",
  epgOffsetHours: 0, epgZoom: 1,
  playlists: migrateStoredSources("tclv.playlists", []), activePlaylistId: safeGet("tclv.activePlaylistId", null),
  epgSources: migrateStoredSources("tclv.epgSources", []),
  sidebarMode: defaultSidebarMode(),
  epgVisible: false,
  favorites: new Set(safeGetJsonArray('tclv.favorites')),
  logoIndexes: [],
  logoResolved: safeGetJsonObject('tclv.logoResolved'),
  logoFailures: new Set(),
  activeGroup: "all",
  streamStatus: Object.create(null),
  multiview: false,
  mvSlot: 0,
  mvChannel1: null,
  hls2: null,
  mpegts2: null,
  locked: false,
  lockTapCount: 0,
  lockTapTimer: 0,
  lockHoldTimer: 0,
  lockHoldStarted: false,
  lockHoldTriggered: false,
  lockButtonHoldTimer: 0,
  autostart: safeGet('tclv.autostart', 'false') === 'true',
  backgroundPlayback: safeGet('tclv.backgroundPlayback', 'true') === 'true',
  favoritesFirst: safeGet('tclv.favoritesFirst', 'false') === 'true'
};

const dom = {
  playlistFile: document.querySelector("#playlistFile"), epgFile: document.querySelector("#epgFile"), epgListFile: document.querySelector("#epgListFile"), exportEpgList: document.querySelector("#exportEpgList"), playlistUrl: document.querySelector("#playlistUrl"), epgUrl: document.querySelector("#epgUrl"), addPlaylistUrl: document.querySelector("#addPlaylistUrl"), addEpgUrl: document.querySelector("#addEpgUrl"), playerSelect: document.querySelector("#playerSelect"), languageSelect: document.querySelector("#languageSelect"), channelGrid: document.querySelector("#channelGrid"), channelTemplate: document.querySelector("#channelTemplate"), video: document.querySelector("#videoPlayer"), artPlayerHost: document.querySelector("#artPlayerHost"), jPlayerHost: document.querySelector("#jPlayerHost"), playerMessage: document.querySelector("#playerMessage"), switchOverlay: document.querySelector("#switchOverlay"), epgGuide: document.querySelector("#epgGuide"), guideRange: document.querySelector("#guideRange"), menuToggle: document.querySelector("#menuToggle"), settingsPanel: document.querySelector("#settingsPanel"), settingsOverlay: document.querySelector("#settingsOverlay"), settingsClose: document.querySelector("#settingsClose"), playlistList: document.querySelector("#playlistList"), epgList: document.querySelector("#epgList"),
  corsProxyInput: document.querySelector("#corsProxy"), epgSearch: document.querySelector("#epgSearch"),
  epgToggle: document.querySelector("#epgToggle"), sidebarToggle: document.querySelector("#sidebarToggle"),
  guidePanel: document.querySelector("#guidePanel") || document.querySelector(".guide-panel"),
  sidebar: document.querySelector("#sidebar") || document.querySelector(".sidebar"),
  qualityControl: document.querySelector("#qualityControl"),
  qualitySelect: document.querySelector("#qualitySelect"),
  reloadEpg: document.querySelector("#reloadEpg"),
  epgRefreshStatus: document.querySelector("#epgRefreshStatus"),
  epgBack: document.querySelector("#epgBack"),
  epgFwd: document.querySelector("#epgFwd"),
  epgZoomIn: document.querySelector("#epgZoomIn"),
  epgZoomOut: document.querySelector("#epgZoomOut"),
  pipButton: document.querySelector("#pipButton"),
  chToggle: document.querySelector("#chToggle"),
  mvToggle: document.querySelector("#mvToggle"),
  mvSlot0: document.querySelector("#mvSlot0"),
  mvSlot1: document.querySelector("#mvSlot1"),
  video2: document.querySelector("#videoPlayer2"),
  playerMessage2: document.querySelector("#playerMessage2"),
  catchupModal: document.querySelector("#catchupModal"),
  exportSettings: document.querySelector("#exportSettings"),
  includeEpgCache: document.querySelector("#includeEpgCache"), backupStatus: document.querySelector("#backupStatus"),
  importFile: document.querySelector("#importFile"),
  programDetailModal: document.querySelector("#programDetailModal"),
  lockButton: document.querySelector("#lockButton"), tvFullscreen: document.querySelector("#tvFullscreen"),
  lockOverlay: document.querySelector("#lockOverlay"),
  lockUnlock: document.querySelector("#lockUnlock"),
  autostartToggle: document.querySelector("#autostartToggle"),
  onTopToggle: document.querySelector("#onTopToggle"), favoritesFirst: document.querySelector("#favoritesFirst"), updateCheck: document.querySelector("#updateCheck"),
  sleepTimerSelect: document.querySelector("#sleepTimerSelect"), textSizeSelect: document.querySelector("#textSizeSelect"),
  parentalPin: document.querySelector("#parentalPin"), parentalWords: document.querySelector("#parentalWords"), parentalSave: document.querySelector("#parentalSave"),
  autostartCheck: document.querySelector("#autostartCheck"),
  backgroundPlaybackToggle: document.querySelector("#backgroundPlaybackToggle"),
  backgroundPlaybackCheck: document.querySelector("#backgroundPlaybackCheck")
};

function t(key) { return translations[state.language]?.[key] || translations.en[key] || key; }
function hashCode(value) { return globalThis.TCLVParsers.hashCode(value); }
function escapeXml(value) { return String(value).replace(/[<>&"']/g, (char) => ({"<":"&lt;",">":"&gt;","&":"&amp;","\"":"&quot;","'":"&apos;"})[char]); }
function normalizeId(value) { return globalThis.TCLVParsers.normalizeId(value); }
function placeholderLogo(name) { const initials = (name || "TV").split(/\s+/).map((part) => part[0]).join("").slice(0,3).toUpperCase(); const hue = Math.abs(hashCode(name || "TV")) % 360; const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="hsl(${hue} 72% 46%)"/><text x="80" y="92" text-anchor="middle" font-family="Arial, sans-serif" font-size="42" font-weight="700" fill="white">${escapeXml(initials)}</text></svg>`; return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; }
const EPG_STEP_HOURS = 1.5;
const EPG_ZOOM_FACTOR = 1.25;

// ── Logo sources ─────────────────────────────────────────────────────────────
// Ordered fallbacks requested by the project:
// 1. iptv-org API, 2. tv-logo/tv-logos, 3. Free-TV/IPTV lists,
// 4. BKPepe/czech-channels-icons, 5. Free-TV/IPTV lists as final retry.
const LOGO_SOURCES = [
  {
    id: 'iptv-org-api',
    label: 'iptv-org API',
    type: 'iptv-org-api',
    channelsUrl: 'https://iptv-org.github.io/api/channels.json',
    logosUrl: 'https://iptv-org.github.io/api/logos.json'
  },
  {
    id: 'tv-logo-tv-logos',
    label: 'tv-logo/tv-logos',
    type: 'candidate'
  },
  {
    id: 'free-tv-iptv-lists',
    label: 'Free-TV/IPTV lists',
    type: 'markdown',
    urls: [
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/lists/slovakia.md',
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/lists/czech_republic.md'
    ]
  },
  {
    id: 'bkpepe-czech-channels-icons',
    label: 'BKPepe/czech-channels-icons',
    type: 'github-directory',
    apiUrl: 'https://api.github.com/repos/BKPepe/czech-channels-icons/contents/'
  },
  {
    id: 'free-tv-iptv-lists-final',
    label: 'Free-TV/IPTV lists final fallback',
    type: 'markdown',
    urls: [
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/lists/slovakia.md',
      'https://raw.githubusercontent.com/Free-TV/IPTV/master/lists/czech_republic.md'
    ]
  }
];

const TV_LOGO_BASE = 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/';
const TV_LOGO_COUNTRIES = ['slovakia', 'czech-republic', 'international', 'hungary', 'poland', 'austria', 'germany', 'united-kingdom', 'france', 'italy', 'spain', 'united-states'];
const TV_LOGO_COUNTRY_SUFFIX = { 'slovakia': 'sk', 'czech-republic': 'cz', 'international': 'int', 'hungary': 'hu', 'poland': 'pl', 'austria': 'at', 'germany': 'de', 'united-kingdom': 'uk', 'france': 'fr', 'italy': 'it', 'spain': 'es', 'united-states': 'us' };

function logoKey(value) {
  return normalizeId(String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')).replace(/-/g, '');
}
function cleanLogoName(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, '')
    .replace(/[ⒼⓈ]/g, '')
    .replace(/^:+/, '')
    .trim();
}
const LOGO_ALIASES = {
  '1': ['Jednotka', 'Jednotka.sk'],
  'jednotka': ['Jednotka.sk'],
  '2': ['Dvojka', 'Dvojka.sk'],
  'dvojka': ['Dvojka.sk'],
  '24': ['RTVS 24', '24.sk'],
  'rtvs24': ['RTVS 24', '24.sk'],
  'markiza': ['Markíza', 'Markiza.sk'],
  'markizakrimi': ['Markíza Krimi', 'MarkizaKrimi.sk'],
  'markizaklasik': ['Markíza Klasik', 'MarkizaKlasik.sk'],
  'doma': ['Doma.sk'],
  'dajto': ['DajTO', 'Dajto.sk'],
  'joj': ['TVJOJ.sk'],
  'jojplus': ['JOJ Plus', 'JOJPlus.sk'],
  'jojcinema': ['JOJ Cinema', 'JOJCinema.sk'],
  'jojsvet': ['JOJ Svet', 'JOJSvet.sk'],
  'wau': ['WAU', 'JOJWAU.sk'],
  'jojko': ['Jojko.sk'],
  'riktv': ['RiK TV', 'RiKTV.sk'],
  'disneychannel': ['Disney Channel Slovakia', 'DisneyChannel.cz', 'DisneyChannel.hu'],
  'disneyjunior': ['Disney Junior Slovakia', 'DisneyJunior.cz', 'DisneyJunior.hu'],
  'minimax': ['Minimax.sk', 'Minimax.cz'],
  'jimjam': ['JimJam.sk', 'JimJam.cz']
};
function channelLogoAliases(channel) {
  var values = [channel.tvgId, channel.tvgName, channel.name, channel.id].filter(Boolean);
  var out = [];
  values.forEach(function(value) {
    out.push(value);
    var key = logoKey(value);
    if (LOGO_ALIASES[key]) out.push(...LOGO_ALIASES[key]);
    var noCountry = String(value).replace(/\.[a-z]{2}$/i, '');
    if (noCountry !== value) out.push(noCountry);
  });
  return [...new Set(out.filter(Boolean))];
}
function channelLogoCacheKey(channel) {
  return logoKey(channel.tvgId || channel.name || channel.id || '');
}
function registerLogo(map, key, url) {
  var cleanKey = logoKey(cleanLogoName(key));
  var cleanUrl = sanitizeLogoUrl(url);
  if (!cleanKey || !cleanUrl || map[cleanKey]) return;
  map[cleanKey] = cleanUrl;
}
function registerLogoAliases(map, aliases, url) {
  aliases.filter(Boolean).forEach(function(alias) { registerLogo(map, alias, url); });
}
function extractLogoUrl(value) {
  var text = String(value || '');
  var htmlImg = text.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  if (htmlImg) return htmlImg[1];
  var markdown = text.match(/!?\[[^\]]*]\((https?:\/\/[^)\s]+)\)/i);
  if (markdown) return markdown[1];
  var bare = text.match(/https?:\/\/[^\s|"'<>)]*/i);
  return bare ? bare[0] : text;
}
function parseMarkdownLogoIndex(text) {
  var map = {};
  String(text || '').split(/\r?\n/).forEach(function(line) {
    var row = line.trim();
    if (!row || row.startsWith('#') || /^[-|:\s]+$/.test(row)) return;
    var cells = row.startsWith('|') ? row.split('|').map(function(cell) { return cell.trim(); }).filter(Boolean) : [];
    var name = '';
    var url = extractLogoUrl(row);
    var epgId = '';
    if (cells.length >= 4 && /^#$/i.test(cells[0])) return;
    if (cells.length >= 4 && /^\d+$/.test(cells[0])) {
      name = cells[1];
      epgId = cells[3];
    } else if (cells.length >= 2) {
      name = cells[0];
      url = extractLogoUrl(cells[cells.length - 1]) || url;
    }
    if (!name || /^channel$/i.test(name) || /^logo$/i.test(url)) {
      var match = row.match(/^\s*[-*]\s*([^:|]+)\s*[:|]\s*(https?:\/\/\S+)/i);
      if (match) { name = match[1].trim(); url = match[2].trim(); }
    }
    name = cleanLogoName(name);
    epgId = cleanLogoName(epgId);
    url = sanitizeLogoUrl(url);
    if (!name || !url) return;
    registerLogo(map, name, url);
    if (epgId) registerLogo(map, epgId, url);
  });
  return map;
}
// iptv-org lists tens of thousands of logos; build the index in slices so a weak
// TV keeps responding to the remote while it is built.
async function parseIptvOrgLogoIndex(channels, logos) {
  var map = {};
  var channelById = {};
  (Array.isArray(channels) ? channels : []).forEach(function(channel) {
    if (channel?.id) channelById[channel.id] = channel;
  });
  var list = (Array.isArray(logos) ? logos : [])
    .filter(function(logo) { return logo?.url && logo?.channel; })
    .sort(function(a, b) { return Number(b.in_use === true) - Number(a.in_use === true); });
  for (var i = 0; i < list.length; i++) {
    if (i && i % 2000 === 0) await yieldToMain();
    var logo = list[i];
    var channel = channelById[logo.channel] || {};
    registerLogoAliases(map, [
      logo.channel,
      logo.channel?.replace(/\.[a-z]{2}$/i, ''),
      channel.name,
      ...(Array.isArray(channel.alt_names) ? channel.alt_names : [])
    ], logo.url);
  }
  return map;
}
function parseGitHubDirectoryLogoIndex(items) {
  var map = {};
  (Array.isArray(items) ? items : []).forEach(function(item) {
    if (item?.type !== 'file' || !/\.(png|jpe?g|svg|webp)$/i.test(item.name || '')) return;
    var name = String(item.name).replace(/\.(png|jpe?g|svg|webp)$/i, '');
    registerLogo(map, name, item.download_url || item.html_url);
  });
  return map;
}
async function fetchJson(url) {
  var response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(response.status + ' ' + response.statusText);
  return response.json();
}
async function fetchTextSource(url) {
  var response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(response.status + ' ' + response.statusText);
  return response.text();
}
async function loadLogoSource(source) {
  if (source.type === 'candidate') return { id: source.id, label: source.label, map: {}, candidate: true };
  if (source.type === 'iptv-org-api') {
    var data = await Promise.all([fetchJson(source.channelsUrl), fetchJson(source.logosUrl)]);
    return { id: source.id, label: source.label, map: await parseIptvOrgLogoIndex(data[0], data[1]) };
  }
  if (source.type === 'markdown') {
    var text = await Promise.all(source.urls.map(fetchTextSource));
    return { id: source.id, label: source.label, map: parseMarkdownLogoIndex(text.join('\n')) };
  }
  if (source.type === 'github-directory') {
    return { id: source.id, label: source.label, map: parseGitHubDirectoryLogoIndex(await fetchJson(source.apiUrl)) };
  }
  return { id: source.id, label: source.label, map: {} };
}
let logoIndexStarted = false;
function scheduleLogoIndex() {
  // Wait for an idle moment after the playlist renders instead of a fixed delay.
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(function() { void initLogoIndex(); }, { timeout: 5000 });
  else setTimeout(initLogoIndex, 1000);
}
async function initLogoIndex() {
  if (logoIndexStarted || !state.channels.some(ch => !sanitizeLogoUrl(ch.logo) && !state.logoResolved[channelLogoCacheKey(ch)])) return;
  logoIndexStarted = true;
  // Download in parallel; build each index between other work, one at a time.
  var results = await Promise.allSettled(LOGO_SOURCES.map(function(source) { return loadLogoSource(source); }));
  state.logoIndexes = results.filter(function(result) { return result.status === 'fulfilled'; }).map(function(result) { return result.value; });
  renderChannels();
  if (state.epgVisible) renderGuide();
}
function indexedLogoCandidates(channel, source) {
  var keys = channelLogoAliases(channel);
  var hits = [];
  for (var i = 0; i < keys.length; i++) {
    var hit = source.map?.[logoKey(keys[i])];
    if (hit && !hits.includes(hit)) hits.push(hit);
  }
  return hits;
}
function tvLogoSlug(name) {
  return String(name || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, '-and-')
    .replace(/\+/g, '-plus')
    .replace(/[()[\]{}'":;!?,.*#@]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function tvLogoCandidates(channel) {
  var slugs = channelLogoAliases(channel).map(tvLogoSlug).filter(Boolean);
  slugs = [...new Set(slugs)];
  return slugs.flatMap(function(slug) {
    return TV_LOGO_COUNTRIES.map(function(country) {
      return TV_LOGO_BASE + country + '/' + slug + '-' + TV_LOGO_COUNTRY_SUFFIX[country] + '.png';
    });
  });
}
function normalizeLogoUrl(url) {
  if (url && location.protocol === 'https:' && url.startsWith('http://')) return url.replace('http://', 'https://');
  return url;
}
function logoCandidates(channel) {
  var urls = [];
  function add(url) {
    url = normalizeLogoUrl(sanitizeLogoUrl(url));
    if (url && !urls.includes(url)) urls.push(url);
  }
  var cached = state.logoResolved[channelLogoCacheKey(channel)];
  add(cached); add(channel.logo);
  for (var i = 0; i < LOGO_SOURCES.length; i++) {
    var source = LOGO_SOURCES[i];
    if (source.type === 'candidate') {
      continue;
    }
    var loaded = state.logoIndexes.find(function(item) { return item.id === source.id; });
    if (loaded) indexedLogoCandidates(channel, loaded).forEach(add);
  }
  tvLogoCandidates(channel).slice(0, 4).forEach(add);
  urls = urls.filter(function(url) {
    var resolved = state.logoResolved[channelLogoCacheKey(channel)];
    return url === resolved || !state.logoFailures.has(url);
  });
  urls = urls.slice(0, 8);
  urls.push(placeholderLogo(channel.name));
  return urls;
}
let logoCacheTimer;
function scheduleLogoCache() { clearTimeout(logoCacheTimer); logoCacheTimer = setTimeout(() => safeSetJson('tclv.logoResolved', Object.fromEntries(Object.entries(state.logoResolved).slice(-2000))), 1500); }
function setLogoImage(imgEl, channel) {
  var candidates = logoCandidates(channel);
  const signature = candidates.join('\n');
  if (imgEl._logoSignature === signature) return;
  imgEl._logoSignature = signature; imgEl.loading = 'lazy'; imgEl.decoding = 'async';
  var idx = 0;
  var current = imgEl.getAttribute('src') || '';
  if (current && !current.startsWith('data:image/') && candidates.includes(current)) return;
  imgEl.onerror = function() {
    if (candidates[idx] && !candidates[idx].startsWith('data:image/')) state.logoFailures.add(candidates[idx]);
    idx += 1;
    imgEl.src = candidates[idx] || placeholderLogo(channel.name);
  };
  imgEl.onload = function() {
    var src = imgEl.getAttribute('src') || '';
    if (src && !src.startsWith('data:image/')) {
      state.logoResolved[channelLogoCacheKey(channel)] = src;
      state.logoFailures.delete(src);
      scheduleLogoCache();
    }
  };
  imgEl.src = candidates[0] || placeholderLogo(channel.name);
  imgEl.alt = channel.name;
}
function uniqueId(seed, existing) { return globalThis.TCLVParsers.uniqueId(seed, existing); }
function channelEpgKeys(channel) { return [...new Set([channel.tvgId, channel.id, channel.name, channel.tvgName, ...channelLogoAliases(channel)].flatMap(globalThis.TCLVParsers.epgKeys))]; }
function parseXml(text) { const doc = new DOMParser().parseFromString(text, "application/xml"); const error = doc.querySelector("parsererror"); if (error) throw new Error(error.textContent || "XML parse error"); return doc; }
function textOf(root, selector) { return root.querySelector(selector)?.textContent?.trim() || ""; }
function escapeHtml(value) { const span = document.createElement("span"); span.textContent = String(value || ""); return span.innerHTML; }
const timeFormatters = new Map();
function formatTime(date) {
  const locale = state.language === "sk" ? "sk-SK" : "en-US";
  if (!timeFormatters.has(locale)) timeFormatters.set(locale, new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }));
  return timeFormatters.get(locale).format(date);
}
function floorToHalfHour(date) { const next = new Date(date); next.setMinutes(date.getMinutes() < 30 ? 0 : 30, 0, 0); return next; }

function parseM3U(text) { return globalThis.TCLVParsers.parseM3U(text); }
function parseXspf(text) {
  const doc = parseXml(text);
  if (doc.documentElement.localName !== 'playlist') throw new Error(t('playlistInvalid'));
  const tracks = [...doc.getElementsByTagNameNS('*', 'track')], channels = [], ids = new Set();
  for (const [index, track] of tracks.entries()) {
    const value = tag => [...track.getElementsByTagNameNS('*', tag)][0]?.textContent?.trim() || '';
    const metadata = new Map([...track.getElementsByTagNameNS('*', 'meta')].map(node => [node.getAttribute('rel'), node.textContent.trim()]));
    const meta = key => metadata.get(key) || '';
    const name = value('title') || meta('tvg-name') || value('annotation') || `Channel ${index + 1}`;
    const url = value('location');
    if (!globalThis.TCLVParsers.streamUrl(url)) continue;
    const legacyId = value('identifier') || track.getAttribute('tvg-id') || track.getAttribute('id') || '';
    const tvgId = meta('tvg-id') || legacyId;
    channels.push({ id: uniqueId(legacyId || name, ids), tvgId, name, url,
      tvgName: meta('tvg-name'), tvgUrl: meta('tvg-url'), tvgCountry: meta('tvg-country'),
      logo: value('image') || meta('tvg-logo'), group: meta('group-title') || value('creator') || value('annotation'),
      catchup: meta('catchup'), catchupSource: meta('catchup-source'), catchupDays: Math.max(0, Math.min(30, parseInt(meta('catchup-days'), 10) || 0)) });
  }
  return channels;
}
function playlistChannels(text, name = '') {
  const channels = /\.xspf(?:\.gz)?(?:$|[?#])/i.test(name) || /<(?:[\w.-]+:)?playlist\b/.test(text) ? parseXspf(text) : parseM3U(text);
  if (!channels.length) throw new Error(t('playlistInvalid'));
  return channels;
}
function parseXmlTvDate(value) { return globalThis.TCLVParsers.parseXmlTvDate(value); }
function parseXmlTv(text) {
  const doc = parseXml(text);
  const epg = new Map();
  const displayNames = new Map();
  for (const item of doc.querySelectorAll("channel")) {
    const id = item.getAttribute("id") || "";
    const name = textOf(item, "display-name");
    if (id && name) displayNames.set(id, name);
  }
  for (const item of doc.querySelectorAll("programme")) {
    const channelId = item.getAttribute("channel") || "";
    const program = {
      channelId,
      channelName: displayNames.get(channelId) || "",
      start: +parseXmlTvDate(item.getAttribute("start")) || 0,
      stop: +parseXmlTvDate(item.getAttribute("stop")) || 0,
      title: textOf(item, "title") || t("noProgram"),
      subTitle: textOf(item, "sub-title"),
      desc: textOf(item, "desc"),
      category: textOf(item, "category"),
      episode: textOf(item, "episode-num"),
      date: textOf(item, "date")
    };
    if (!program.start || !program.stop || program.stop <= program.start) continue;
    if (!epg.has(channelId)) epg.set(channelId, []);
    epg.get(channelId).push(program);
  }
  for (const entries of epg.values()) entries.sort((a,b)=>a.start-b.start);
  return epg;
}
function mergeEpgMaps(maps) {
  const merged = new Map(), seen = new Set();
  for (const map of maps) {
    const source = globalThis.TCLVEpg.sourceKey(map.sourceUrl);
    for (const [channelId, programs] of map) {
      if (!merged.has(channelId)) merged.set(channelId, []);
      for (const program of programs) {
        const key = `${source}|${channelId}|${+program.start}|${+program.stop}|${program.title}`;
        if (seen.has(key)) continue;
        seen.add(key); merged.get(channelId).push(source ? { ...program, epgSource: source } : program);
      }
    }
  }
  for (const entries of merged.values()) entries.sort((a, b) => a.start - b.start);
  return merged;
}
const epgProgramCache = new Map();
let epgNameIndex = globalThis.TCLVEpg.buildIndex(new Map());
function reindexEpg() { epgNameIndex = globalThis.TCLVEpg.buildIndex(state.epg); epgProgramCache.clear(); }
function findPrograms(channel) {
  if (!epgProgramCache.has(channel.id)) epgProgramCache.set(channel.id, globalThis.TCLVEpg.programsFor(epgNameIndex, channel, channelLogoAliases(channel)));
  return epgProgramCache.get(channel.id);
}
function nextProgramIndex(programs, now) {
  let lo = 0, hi = programs.length;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (programs[mid].start <= now) lo = mid + 1; else hi = mid; }
  return lo;
}
function currentProgram(channel, now = new Date()) { return globalThis.TCLVEpg.activeProgram(findPrograms(channel), +now); }
function nextProgram(channel, now = new Date()) { const programs = findPrograms(channel); return programs[nextProgramIndex(programs, now)] || null; }
function progress(program, now = new Date()) { if (!program) return 0; const total = program.stop - program.start; if (total <= 0) return 0; return Math.max(0, Math.min(100, ((now - program.start) / total) * 100)); }
function selectedChannel() { return state.channels.find((channel) => channel.id === state.selectedChannelId) || state.channels[0] || null; }
// Display/navigation order: the playlist order, or favourites first when enabled.
// Channel numbers and stable ids are unaffected.
const channelOrderCache = { channels: null, version: -1, enabled: false, result: [] };
let favoritesVersion = 0;
function filteredChannels() {
  const enabled = state.favoritesFirst && state.favorites.size > 0;
  if (!enabled) return state.channels;
  const cache = channelOrderCache;
  if (cache.channels !== state.channels || cache.version !== favoritesVersion || !cache.enabled) {
    const favorites = [], others = [];
    for (const channel of state.channels) (state.favorites.has(channel.id) ? favorites : others).push(channel);
    Object.assign(cache, { channels: state.channels, version: favoritesVersion, enabled: true, result: favorites.concat(others) });
  }
  return cache.result;
}
function isFavorite(id) { return state.favorites.has(id); }
function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id); else state.favorites.add(id);
  favoritesVersion++; syncWatchNext();
  safeSet('tclv.favorites', JSON.stringify([...state.favorites]));
  renderChannels();
}
function extractM3UEpgUrls(text) {
  const first = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].trim();
  const header = first.startsWith('#EXTM3U') ? ['x-tvg-url', 'url-tvg', 'tvg-url'].flatMap(key => globalThis.TCLVParsers.attr(first, key).split(',')) : [];
  return [...new Set([...header, ...state.channels.map(channel => channel.tvgUrl)].map(url => String(url || '').trim()).filter(url => /^https?:\/\//i.test(url)))];
}

// ── Multi-view ────────────────────────────────────────────────────────────────
function toggleMultiview() {
  state.multiview = !state.multiview;
  var stage = document.querySelector('.player-stage');
  stage?.classList.toggle('multiview', state.multiview);
  if (dom.mvSlot1) dom.mvSlot1.hidden = !state.multiview;
  if (dom.mvToggle) { dom.mvToggle.classList.toggle('active', state.multiview); dom.mvToggle.setAttribute('aria-pressed', String(state.multiview)); }
  if (!state.multiview) { destroySlot1(); state.mvChannel1 = null; state.mvSlot = 0; setMvFocus(0); renderChannels(); }
  else { setMvFocus(0); }
}
function setMvFocus(n) {
  state.mvSlot = n;
  dom.mvSlot0?.classList.toggle('mv-focused', n === 0);
  dom.mvSlot1?.classList.toggle('mv-focused', n === 1);
}
let slot1Generation = 0;
function destroySlot1() {
  slot1Generation++;
  if (state.hls2) { try { state.hls2.destroy(); } catch {} state.hls2 = null; }
  if (state.mpegts2) { try { state.mpegts2.destroy(); } catch {} state.mpegts2 = null; }
  if (dom.video2) { dom.video2.pause(); dom.video2.removeAttribute('src'); dom.video2.load(); }
}
function stopSlot1Media() {
  if (state.hls2) { try { state.hls2.destroy(); } catch {} state.hls2 = null; }
  if (state.mpegts2) { try { state.mpegts2.destroy(); } catch {} state.mpegts2 = null; }
  if (dom.video2) { dom.video2.pause(); dom.video2.removeAttribute('src'); dom.video2.load(); }
}
async function playInSlot1(channel) {
  const run = ++slot1Generation;
  stopSlot1Media();
  if (!dom.video2) return;
  var url = channel.url;
  if (dom.playerMessage2) dom.playerMessage2.style.display = 'none';
  if (isBlockedWebStream(url)) {
    if (dom.playerMessage2) {
      dom.playerMessage2.textContent = t('webStreamHint');
      dom.playerMessage2.style.display = 'block';
    }
    return;
  }
  var type = getStreamType(url);
  try {
    if (type === 'hls') {
      await ensureHls();
      if (run !== slot1Generation) return;
      if (window.Hls?.isSupported()) {
        var hls = new window.Hls(hlsConfig(url));
        state.hls2 = hls;
        hls.on(window.Hls.Events.ERROR, function(_e, data) { if (data.fatal && state.hls2 === hls) { stopSlot1Media(); if (dom.playerMessage2) { dom.playerMessage2.textContent = t('streamUnavailable'); dom.playerMessage2.style.display = 'block'; } } });
        hls.loadSource(url);
        hls.attachMedia(dom.video2);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function() { dom.video2.muted = true; dom.video2.play().catch(function() {}); });
        return;
      }
    }
    if (type === 'ts') {
      await ensureMpegts();
      if (run !== slot1Generation) return;
      if (window.mpegts?.isSupported()) {
        state.mpegts2 = window.mpegts.createPlayer({ type: 'mpegts', isLive: true, url: streamUrl(url) });
        state.mpegts2.attachMediaElement(dom.video2);
        state.mpegts2.load();
        dom.video2.muted = true;
        dom.video2.play().catch(function() {});
        return;
      }
    }
    dom.video2.src = streamUrl(url);
    dom.video2.muted = true;
    dom.video2.play().catch(function() {});
  } catch {}
}
// ── Catchup ───────────────────────────────────────────────────────────────────
function catchupInertNodes() {
  const stage = stageElement();
  const stageNodes = dom.catchupModal.parentElement === stage ? [...stage.children].filter(node => node !== dom.catchupModal) : [stage];
  return [document.querySelector('.topbar'), dom.sidebar, dom.guidePanel, ...stageNodes].filter(Boolean);
}
function openCatchup(channel) {
  if (!dom.catchupModal) return;
  catchupReturnFocus = document.activeElement;
  hostStageDialog(dom.catchupModal);
  catchupInertNodes().forEach(node => node.setAttribute('inert', ''));
  dom.catchupModal.setAttribute('role', 'dialog'); dom.catchupModal.setAttribute('aria-modal', 'true');
  dom.catchupModal.innerHTML = '';
  var header = document.createElement('div'); header.className = 'catchup-header';
  var title = document.createElement('h3'); title.textContent = t('channelArchive') + ' · ' + channel.name;
  var closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.textContent = '✕'; closeBtn.setAttribute('aria-label', programDetailText('close')); closeBtn.addEventListener('click', closeCatchupModal);
  header.append(title, closeBtn);
  var body = document.createElement('div'); body.className = 'catchup-body';
  var days = Math.min(channel.catchupDays || 7, 30);
  var now = new Date();
  for (var d = 0; d < days; d++) {
    var date = new Date(now);
    date.setDate(date.getDate() - d);
    date.setHours(0, 0, 0, 0);
    var dayEl = document.createElement('div'); dayEl.className = 'catchup-day';
    var dayHeader = document.createElement('button'); dayHeader.type = 'button'; dayHeader.className = 'catchup-day-header';
    var dayLabel = d === 0 ? t('today') : d === 1 ? t('yesterday') : date.toLocaleDateString(state.language === 'sk' ? 'sk-SK' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' });
    dayHeader.innerHTML = '<span>' + dayLabel + '</span><span aria-hidden="true">' + (d > 0 ? '▼' : '▲') + '</span>'; dayHeader.setAttribute('aria-expanded', String(d === 0));
    var hoursEl = document.createElement('div'); hoursEl.className = 'catchup-hours'; if (d > 0) hoursEl.hidden = true;
    // With an EPG, offer the day's aired programmes at their real start times;
    // whole hours remain the fallback for channels without a guide.
    var dayEnd = new Date(date); dayEnd.setDate(dayEnd.getDate() + 1);
    var aired = catchupPrograms(channel, now).filter(function(program) { return program.start >= date && program.start < dayEnd; });
    aired.forEach(function(program) {
      var programBtn = document.createElement('button'); programBtn.type = 'button'; programBtn.className = 'catchup-hour catchup-program';
      programBtn.textContent = formatTime(program.start) + '  ' + program.title;
      programBtn.addEventListener('click', function() { playCatchupProgram(channel, program); });
      hoursEl.append(programBtn);
    });
    var maxHour = aired.length ? -1 : d === 0 ? now.getHours() : 23;
    for (var h = 0; h <= maxHour; h++) {
      var start = new Date(date); start.setHours(h);
      var hourBtn = document.createElement('button'); hourBtn.className = 'catchup-hour';
      hourBtn.textContent = String(h).padStart(2, '0') + ':00';
      hourBtn.dataset.start = start.toISOString();
      (function(ch, s) { hourBtn.addEventListener('click', function() { playCatchup(ch, new Date(s), 60); }); })(channel, start.toISOString());
      hoursEl.append(hourBtn);
    }
    dayHeader.addEventListener('click', function(e) { var h = e.currentTarget.nextElementSibling; h.hidden = !h.hidden; e.currentTarget.setAttribute('aria-expanded', String(!h.hidden)); e.currentTarget.querySelector('span:last-child').textContent = h.hidden ? '▼' : '▲'; });
    dayEl.append(dayHeader, hoursEl); body.append(dayEl);
  }
  dom.catchupModal.append(header, body);
  dom.catchupModal.hidden = false; closeBtn.focus();
}
// Programmes of a catch-up channel that started inside its archive window, newest last.
function catchupPrograms(channel, now = new Date()) {
  if (!(channel?.catchupDays > 0)) return [];
  const oldest = +now - channel.catchupDays * 86400000;
  return findPrograms(channel).filter(program => +program.start < +now && +program.start >= oldest);
}
function playCatchupProgram(channel, program) {
  // A programme still on air plays from its start up to now.
  const end = Math.min(+program.stop, Date.now());
  playCatchup(channel, new Date(program.start), Math.max(1, Math.ceil((end - +program.start) / 60000)));
}
let catchupReturnFocus;
function closeCatchupModal() {
  if (dom.catchupModal) dom.catchupModal.hidden = true;
  catchupInertNodes().forEach(node => node.removeAttribute('inert'));
  if (catchupReturnFocus?.isConnected) catchupReturnFocus.focus();
}
function playCatchup(channel, start, duration) {
  var url = buildCatchupUrl(channel, start, duration);
  if (!url) { showMessage(t('catchupUnavailable')); return; }
  closeCatchupModal();
  setPlayerActive(true);
  stopInternalPlayers(); showHtmlVideo();
  dom.video.removeAttribute('src'); dom.video.load();
  const archive = Object.assign({}, channel, { url: url });
  playChannel(archive);
}
// ── Export / Import ───────────────────────────────────────────────────────────
function fallbackExportFile(content, filename, mime) {
  var blob = new Blob([content], { type: mime || 'text/plain' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}
async function saveExportedFile(content, filename, mime, successMessage) {
  // Android WebViews don't handle <a download> blob URLs on their own — there's
  // no DownloadListener wired up, so the fallback below silently does nothing.
  // Route through a native SAF "Save As" dialog instead so the user actually
  // gets a picker and a file lands where they chose it to.
  var TCLVPlayer = window.Capacitor?.Plugins?.TCLVPlayer;
  async function* pieces() {
    if (typeof content !== 'string') { yield* content; return; }
    for (let i = 0; i < content.length;) {
      let end = Math.min(content.length, i + 32768);
      if (end < content.length && /[\uD800-\uDBFF]/.test(content[end - 1])) end++;
      yield content.slice(i, end); i = end;
    }
  }
  if (getPlatform() === 'android' && TCLVPlayer?.beginTextExport) {
    const { id } = await TCLVPlayer.beginTextExport();
    try {
      for await (const part of pieces()) await TCLVPlayer.appendTextExport({ id, content: part });
      await TCLVPlayer.finishTextExport({ id, filename, mimeType: mime || 'text/plain' });
    } catch (error) { await TCLVPlayer.cancelTextExport({ id }).catch(() => {}); throw error; }
  } else if (getPlatform() === 'android' && TCLVPlayer?.saveTextFile && typeof content === 'string') {
    try {
      await TCLVPlayer.saveTextFile({ filename: filename, content: content, mimeType: mime || 'text/plain' });
      if (successMessage) showMessage(successMessage);
    } catch (error) {
      if (!/cancelled|canceled/i.test(error.message || '')) showMessage(t('loadError') + ' (export)');
    }
    return;
  } else {
    const parts = []; let bytes = 0;
    for await (const part of pieces()) {
      bytes += new globalThis.TextEncoder().encode(part).length;
      if (bytes > 256 * 1024 * 1024) throw new Error('Backup exceeds 256 MiB');
      parts.push(part);
    }
    fallbackExportFile(new Blob(parts, { type: mime || 'text/plain' }), filename, mime);
  }
  if (successMessage) showMessage(successMessage);
}
async function exportSettings() {
  if (dom.exportSettings.disabled) return;
  dom.exportSettings.disabled = true; dom.exportSettings.setAttribute('aria-busy', 'true');
  dom.backupStatus.textContent = t('backupPreparing');
  try {
  var data = {
    version: 2, activePlaylistId: state.activePlaylistId,
    playlists: state.playlists.map(function(p) {
      var item = exportableSourceRecord(p);
      delete item.active;
      return item;
    }),
    epgSources: state.epgSources.map(function(s) {
      var item = exportableSourceRecord(s);
      delete item.type;
      if (s.origin === 'network' && !dom.includeEpgCache.checked) { delete item.text; delete item.fetchedAt; }
      else if (s.nativeCache && !item.text) item.text = globalThis.TCLVBackup.textSource(() => nativeEpgText(s.nativeCache));
      return item;
    }),
    favorites: [...state.favorites],
    language: state.language, player: state.player, players: platformPlayersSnapshot(), corsProxy: state.corsProxy
  };
  dom.backupStatus.textContent = t('backupSaving');
  await saveExportedFile(globalThis.TCLVBackup.chunks(data), 'tclvplayer-settings.json', 'application/json', t('exportSettings'));
  dom.backupStatus.textContent = t('backupDone');
  } catch (error) { dom.backupStatus.textContent = t(/cancelled|canceled/i.test(error.message || '') ? 'backupCancelled' : 'backupFailed'); }
  finally { dom.exportSettings.disabled = false; dom.exportSettings.removeAttribute('aria-busy'); }
}
function epgListTemplateText() {
  var lines = state.epgSources
    .filter(function(s) { return s.source && /^https?:\/\//i.test(s.source); })
    .map(function(s) { return (s.name || sourceNameFromUrl(s.source, 'epg.xml')) + ' = ' + s.source; });
  return '# TCLVPlayer — zoznam EPG zdrojov (export)\n'
    + '# Formát: Nazov = URL. Riadky zacinajuce # su komentare.\n'
    + '# Uprav a naimportuj cez Nastavenia -> EPG zdroje -> "Import EPG".\n\n'
    + lines.join('\n') + (lines.length ? '\n' : '');
}
async function exportEpgListFile() {
  var text = epgListTemplateText();
  try { await saveExportedFile(text, 'tclvplayer-epg-list.txt', 'text/plain', t('epgListExported')); }
  catch (error) { if (!/cancelled|canceled/i.test(error.message || '')) showMessage(t('backupFailed')); }
}
async function importSettingsFromFile(file) {
  try {
    const data = globalThis.TCLVStorage.validateBackup(JSON.parse(await readFile(file)));
    // Validate everything first and commit durable state atomically before touching UI.
    await persistSourcesPending.catch(function() {});
    await globalThis.TCLVStorage.saveSnapshot(data);
    state.playlists = data.playlists; state.epgSources = data.epgSources;
    state.activePlaylistId = data.activePlaylistId;
    state.favorites = new Set(data.favorites); state.language = data.language;
    safeSetJson('tclv.favorites', data.favorites); safeSet('tclv.language', data.language);
    for (const [key, value] of Object.entries(data.players)) safeSet('tclv.player.' + key, value);
    state.player = data.player || defaultPlayer(); saveCurrentPlayer();
    state.corsProxy = data.corsProxy; safeSet('tclv.corsProxy', data.corsProxy);
    safeSet('tclv.activePlaylistId', state.activePlaylistId || '');
    if (dom.corsProxyInput) dom.corsProxyInput.value = data.corsProxy;
    state.epg = new Map(); epgProgramCache.clear();
    renderAll();
    if (state.activePlaylistId) await activatePlaylist(state.activePlaylistId);
    else { state.channels = []; renderAll(); }
    await reloadEpgSources();
    showMessage(t('settingsImported'));
  } catch (err) { showMessage(t('loadError') + ' ' + (err.message || '')); }
}
function setStreamStatus(channelId, status) {
  state.streamStatus[channelId] = status;
  updateChannelStatusDot(channelId);
}
function updateChannelStatusDot(channelId) {
  var card = [...dom.channelGrid.querySelectorAll('.channel-card')].find(node => node.dataset.channelId === channelId);
  if (!card) return;
  var dot = card.querySelector('.status-dot');
  if (!dot) return;
  var s = state.streamStatus[channelId];
  dot.className = 'status-dot' + (s ? ' ' + s : '');
}
function isTextField(node) {
  return !!node && (node.tagName === 'TEXTAREA' || (node.tagName === 'INPUT' && !/^(?:button|checkbox|radio|range|file|submit|reset|color)$/i.test(node.type)) || node.isContentEditable);
}
// Android forwards hardware-keyboard arrows to a focused text field so the caret moves.
function syncAndroidTextFocus() {
  if (getPlatform() !== 'android') return;
  window.Capacitor?.Plugins?.TCLVPlayer?.setTextInputFocus?.({ focused: isTextField(document.activeElement) && !document.activeElement.readOnly })?.catch?.(function() {});
}
// A TV opens the on-screen keyboard for any editable field that gets focus, so walking
// through Settings kept covering the screen. Fields stay read-only until OK is pressed.
function isTv() { return 'tv' in document.documentElement.dataset; }
let editingField = null, editingHeight = 0, keyboardSeen = false;
function armTvTextFields() {
  if (isTv()) for (const field of document.querySelectorAll('.settings-panel input, .guide-panel input')) if (isTextField(field)) field.readOnly = true;
}
function startTextEditing(field) {
  // The keyboard follows a focus change, so the now editable field is focused again.
  field.blur();
  editingField = field; editingHeight = window.innerHeight; keyboardSeen = false;
  field.readOnly = false; field.focus();
  try { field.setSelectionRange(field.value.length, field.value.length); } catch { /* Not every type has a caret. */ }
}
function stopTextEditing() {
  if (!editingField) return;
  editingField.readOnly = true; editingField = null; syncAndroidTextFocus();
}
// Closing the keyboard gives the page its height back: the remote moves again.
function trackTvKeyboard() {
  if (!editingField) return;
  if (window.innerHeight < editingHeight - 80) keyboardSeen = true;
  else if (keyboardSeen) stopTextEditing();
}
function syncAndroidPlaybackActive(active) {
  if (getPlatform() !== 'android') return;
  window.Capacitor?.Plugins?.TCLVPlayer?.setPlaybackActive({ active: !!active }).catch(function() {});
}
const videoStatusBindings = new WeakMap();
function bindVideoStatusEvents(videoEl, expectedId) {
  videoStatusBindings.get(videoEl)?.abort();
  const binding = new AbortController();
  videoStatusBindings.set(videoEl, binding);
  var markOk = function() {
    if (state.selectedChannelId === expectedId) setStreamStatus(expectedId, 'ok');
  };
  var markError = function() {
    // load() clears MediaError but a previous source's error event may already
    // be queued, including when retrying the same channel through another route.
    if (videoEl.error && state.selectedChannelId === expectedId) {
      setStreamStatus(expectedId, 'error');
      syncAndroidPlaybackActive(false);
    }
  };
  ['playing', 'canplay', 'loadeddata'].forEach(function(eventName) {
    videoEl.addEventListener(eventName, markOk, { once: true, signal: binding.signal });
  });
  videoEl.addEventListener('timeupdate', function onTimeUpdate() {
    if (state.selectedChannelId === expectedId && videoEl.currentTime > 0) setStreamStatus(expectedId, 'ok');
    videoEl.removeEventListener('timeupdate', onTimeUpdate);
  }, { signal: binding.signal });
  videoEl.addEventListener('error', markError, { signal: binding.signal });
}
function togglePip() {
  if (getPlatform() === 'android') {
    if (window.Capacitor?.Plugins?.TCLVPlayer) {
      window.Capacitor.Plugins.TCLVPlayer.enterPip({}).catch(function() { showMessage(t('optionalMissing')); });
    }
    return;
  }
  if (!document.pictureInPictureEnabled) return;
  var videoEl = state.artPlayer ? state.artPlayer.video : dom.video;
  if (document.pictureInPictureElement) { document.exitPictureInPicture().catch(function() {}); }
  else { videoEl.requestPictureInPicture().catch(function() {}); }
}
function renderSourceLists() {
  const focused = document.activeElement;
  const focusSource = focused?.closest('.source-item')?.dataset.sourceId;
  const focusAction = focused?.dataset.action;

  if (dom.playlistList) {
    dom.playlistList.innerHTML = "";
    state.playlists.forEach((item) => {
      const row = document.createElement("div"); row.dataset.sourceId = item.id; row.className = `source-item${item.id === state.activePlaylistId ? " active" : ""}`;
      const plOrigin = t(item.origin || (item.source?.startsWith('http') ? 'network' : 'local')); row.innerHTML = `<div class="source-main"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(plOrigin)}</span></div><span class="source-chip">${escapeHtml(item.type)}</span><div class="source-actions"><button data-action="use">Use</button><button data-action="remove">X</button></div>`;
      row.querySelector('[data-action="use"]').addEventListener('click', ()=>activatePlaylist(item.id, { forceReload: item.id === state.activePlaylistId && item.origin !== 'local' }));
      row.querySelector('[data-action="remove"]').addEventListener('click', ()=>removePlaylist(item.id));
      dom.playlistList.append(row);
    });
  }
  if (dom.epgList) {
    dom.epgList.innerHTML = "";
    state.epgSources.forEach((item) => {
      const isActive = item.active !== false;
      const row = document.createElement("div"); row.dataset.sourceId = item.id; row.className = 'source-item' + (isActive ? ' active' : '');
      const epgOrigin = t(item.origin || (item.source?.startsWith('http') ? 'network' : 'local')); row.innerHTML = `<div class="source-main"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(epgOrigin)}</span></div><span class="source-chip">EPG</span><div class="source-actions"><button data-action="toggle">Use</button><button data-action="remove">X</button></div>`;
      if (item.status) {
        const detail = document.createElement('small'); detail.className = 'source-status';
        const labels = { loading: 'epgSourceLoading', ready: 'epgSourceReady', unmatched: 'epgSourceUnmatched', outdated: 'epgSourceOutdated', future: 'epgSourceFuture', noCurrent: 'epgSourceNoCurrent', empty: 'epgSourceEmpty', error: 'epgSourceError' };
        detail.textContent = t(labels[item.status] || 'epgSourceError') + (item.error ? ': ' + item.error : '');
        if (item.status === 'ready' && item.stats) detail.textContent += ' · ' + item.stats.kept + ' ' + (state.language === 'sk' ? 'programov' : 'programmes') + ' · ' + (item.stats.current || 0) + ' ' + t('now').toLowerCase();
        row.querySelector('.source-main').append(detail); row.dataset.status = item.status;
      }
      row.querySelector('[data-action="toggle"]').addEventListener('click', ()=>toggleEpgSource(item.id));
      row.querySelector('[data-action="remove"]').addEventListener('click', ()=>removeEpgSource(item.id));
      dom.epgList.append(row);
    });
  }
  if (focusSource && focusAction) {
    const row = [...dom.settingsPanel.querySelectorAll('.source-item')].find(node => node.dataset.sourceId === focusSource);
    row?.querySelector('[data-action="' + focusAction + '"]')?.focus({ preventScroll: true });
  }
}

function translateUi() {
  document.documentElement.lang = state.language; dom.languageSelect.value = state.language; dom.playerSelect.value = state.player;
  document.querySelectorAll('[data-i18n]').forEach((node)=>{ node.textContent = t(node.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node)=>{ node.placeholder = t(node.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach((node)=>{ node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-title]').forEach((node)=>{ node.title = t(node.dataset.i18nTitle); });
  syncCustomSelects();
}
function customSelectOptions(select) {
  return Array.from(select.options).filter(function(option) {
    return !option.disabled && !option.hidden && option.style.display !== 'none';
  });
}
function nativeSelectForCustom(custom) {
  return document.getElementById(custom.dataset.for || '');
}
function closeCustomSelect(custom, restore = false) {
  if (!custom) return;
  custom.classList.remove('open');
  custom.querySelector('.custom-select-button')?.setAttribute('aria-expanded', 'false');
  var menu = custom.querySelector('.custom-select-menu');
  if (menu) menu.hidden = true;
  if (restore) focusRemoteControl(custom.querySelector('.custom-select-button'));
}
function closeCustomSelects(except) {
  document.querySelectorAll('.custom-select').forEach(function(custom) {
    if (custom !== except) closeCustomSelect(custom);
  });
}
function syncCustomSelect(custom) {
  var select = nativeSelectForCustom(custom);
  if (!custom || !select) return;
  var button = custom.querySelector('.custom-select-button');
  var menu = custom.querySelector('.custom-select-menu');
  if (!button || !menu) return;
  var selected = select.selectedOptions[0] || customSelectOptions(select)[0];
  button.textContent = selected?.textContent || '';
  menu.querySelectorAll('.custom-select-option').forEach(function(option) {
    option.setAttribute('aria-selected', String(option.dataset.value === select.value));
  });
}
function syncCustomSelects() {
  document.querySelectorAll('.custom-select').forEach(syncCustomSelect);
}
function renderCustomSelectOptions(custom) {
  var select = nativeSelectForCustom(custom);
  if (!custom || !select) return;
  var menu = custom.querySelector('.custom-select-menu');
  if (!menu) return;
  menu.replaceChildren();
  customSelectOptions(select).forEach(function(option) {
    var item = document.createElement('button');
    item.type = 'button';
    item.className = 'custom-select-option';
    item.dataset.value = option.value;
    item.setAttribute('role', 'option');
    item.textContent = option.textContent;
    item.addEventListener('click', function() {
      select.value = option.value;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
      closeCustomSelect(custom, true);
    });
    menu.append(item);
  });
  syncCustomSelect(custom);
}
function initCustomSelect(custom) {
  if (!custom || custom.dataset.ready === 'true') return;
  var button = custom.querySelector('.custom-select-button');
  var menu = custom.querySelector('.custom-select-menu');
  if (!button || !menu) return;
  button.addEventListener('click', function() {
    closeCustomSelects(custom);
    var open = custom.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    if (open) focusRemoteControl(menu.querySelector('[aria-selected="true"]') || menu.firstElementChild);
  });
  document.addEventListener('click', function(event) {
    if (custom.classList.contains('open') && !custom.contains(event.target)) {
      closeCustomSelect(custom, menu.contains(document.activeElement));
    }
  });
  custom.dataset.ready = 'true';
  renderCustomSelectOptions(custom);
}
function initCustomSelects() {
  document.querySelectorAll('.custom-select').forEach(initCustomSelect);
}
const channelWindow = { start: 0, rowHeight: 76, source: null };
const CHANNEL_WINDOW_SIZE = 70;
function channelWindowStart(index) {
  return Math.max(0, Math.min(index - 12, filteredChannels().length - CHANNEL_WINDOW_SIZE));
}
function focusChannelIndex(index) {
  const ordered = filteredChannels();
  index = Math.max(0, Math.min(ordered.length - 1, index));
  if (ordered.length > 150 && (index < channelWindow.start || index >= channelWindow.start + CHANNEL_WINDOW_SIZE)) {
    channelWindow.start = channelWindowStart(index);
    renderChannels();
  }
  const card = [...dom.channelGrid.querySelectorAll('.channel-card')].find(node => node.dataset.channelId === ordered[index]?.id);
  card?.focus({ preventScroll: true }); card?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
// Row height in layout pixels: with the larger text size (CSS zoom) the client rect is
// scaled while scrollTop and style heights are not.
function layoutHeight(node) { return node ? node.getBoundingClientRect().height / (node.currentCSSZoom || 1) : 0; }
function renderChannels() {
  const measured = layoutHeight(dom.channelGrid.querySelector('.channel-card'));
  if (measured) channelWindow.rowHeight = measured + 4;
  const allChannels = filteredChannels();
  const focused = document.activeElement?.closest('.channel-card');
  const focusId = focused?.dataset.channelId;
  const focusClass = document.activeElement?.className;
  if (channelWindow.source !== allChannels) { channelWindow.source = allChannels; channelWindow.start = 0; dom.channelGrid.replaceChildren(); dom.channelGrid.scrollTop = 0; }
  const virtual = allChannels.length > 150;
  const start = virtual ? Math.max(0, Math.min(channelWindow.start, allChannels.length - CHANNEL_WINDOW_SIZE)) : 0;
  channelWindow.start = start;
  const channels = virtual ? allChannels.slice(start, start + CHANNEL_WINDOW_SIZE) : allChannels;
  const scrollTop = dom.channelGrid.scrollTop;
  const existing = new Map([...dom.channelGrid.querySelectorAll('.channel-card')].map(node => [node.dataset.channelId, node]));
  const visibleIds = new Set(channels.map(channel => channel.id));
  for (const [id, node] of existing) if (!visibleIds.has(id)) node.remove();
  let top = dom.channelGrid.querySelector('.channel-spacer-top'), bottom = dom.channelGrid.querySelector('.channel-spacer-bottom');
  if (!top) { top = document.createElement('div'); top.className = 'channel-spacer-top'; top.setAttribute('aria-hidden', 'true'); dom.channelGrid.prepend(top); }
  if (!bottom) { bottom = document.createElement('div'); bottom.className = 'channel-spacer-bottom'; bottom.setAttribute('aria-hidden', 'true'); dom.channelGrid.append(bottom); }
  top.style.height = virtual ? start * channelWindow.rowHeight + 'px' : '0px';
  bottom.style.height = virtual ? Math.max(0, allChannels.length - start - channels.length) * channelWindow.rowHeight + 'px' : '0px';
  dom.channelGrid.querySelector('.empty-state')?.remove();
  if (!channels.length) {
    // First run: a focusable action instead of a hint, so a TV remote can start setup.
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const text = document.createElement('p'); text.textContent = t('noChannels');
    const add = document.createElement('button'); add.type = 'button'; add.className = 'empty-action'; add.textContent = t('addFirstPlaylist');
    add.addEventListener('click', () => openSettings(dom.playlistUrl));
    empty.append(text, add);
    dom.channelGrid.append(empty);
    ensureTvFocus();
    return;
  }
  const now = new Date();
  let nextNode = top.nextElementSibling;
  channels.forEach((channel, position) => {
    const reused = existing.get(channel.id);
    const node = reused || dom.channelTemplate.content.firstElementChild.cloneNode(true);
    const program = currentProgram(channel, now);
    node.dataset.id = channel.id;
    node.dataset.channelId = channel.id;
    node.tabIndex = 0;
    node.setAttribute('role', 'listitem');
    node.setAttribute('aria-setsize', String(allChannels.length)); node.setAttribute('aria-posinset', String(start + position + 1));
    node.setAttribute('aria-label', channel.name);
    node.classList.toggle('active', channel.id === state.selectedChannelId);
    setLogoImage(node.querySelector('.channel-logo'), channel);
    node.querySelector('h3').textContent = channel.name;
    node.querySelector('p').textContent = program?.title || t('noProgram');
    node.querySelector('.progress-track span').style.width = `${progress(program, now)}%`;
    var favBtn = node.querySelector('.fav-action');
    if (favBtn) {
      favBtn.classList.toggle('active', isFavorite(channel.id));
      favBtn.textContent = isFavorite(channel.id) ? '★' : '☆';
      favBtn.title = t('groupFavorites');
      if (!reused) favBtn.addEventListener('click', function(event) { event.stopPropagation(); toggleFavorite(channel.id); });
    }
    var dot = node.querySelector('.status-dot');
    if (dot) {
      var s = state.streamStatus[channel.id];
      dot.className = 'status-dot' + (s ? ' ' + s : '');
    }
    if (!reused) {
    node.addEventListener('click', () => selectChannel(channel.id));
    node.addEventListener('keydown', (event) => {
      if (isSelectKey(event) && event.target === node) {
        event.preventDefault();
        selectChannel(channel.id);
      }
    });
    }
    // Prepend earlier rows before retained cards; appending them reorders the list
    // and lets browser scroll anchoring repeatedly shift the virtual window.
    if (node !== nextNode) dom.channelGrid.insertBefore(node, nextNode);
    nextNode = node.nextElementSibling;
  });
  const first = dom.channelGrid.querySelector('.channel-card');
  if (first) channelWindow.rowHeight = layoutHeight(first) + 4;
  dom.channelGrid.scrollTop = scrollTop;
  if (focusId && !document.activeElement?.closest('.channel-card')) {
    const card = [...dom.channelGrid.querySelectorAll('.channel-card')].find(node => node.dataset.channelId === focusId);
    const child = card && focusClass && [...card.querySelectorAll('button')].find(node => node.className === focusClass);
    (child || card)?.focus({ preventScroll: true });
  }
  ensureTvFocus();
}
// A TV has no pointer: show where the remote is from the first rendered list on.
function ensureTvFocus() {
  if (!('tv' in document.documentElement.dataset) || document.activeElement !== document.body || lastRemoteFocus?.isConnected) return;
  if (!state.locked && !openRemoteModal()) focusSelectedChannel();
}
function updateChannelSelectionUi() {
  dom.channelGrid.querySelectorAll('.channel-card').forEach(function(card) {
    card.classList.toggle('active', card.dataset.channelId === state.selectedChannelId);
  });
}
function setSidebarMode(mode, persist) {
  state.sidebarMode = ['full', 'rail', 'hidden'].includes(mode) ? mode : 'full';
  if (persist) {
    safeSet('tclv.sidebarMode', state.sidebarMode);
    safeSet('tclv.sidebarVisible', state.sidebarMode === 'hidden' ? 'false' : 'true');
  }
  var workspace = document.querySelector('.workspace');
  workspace?.classList.toggle('sidebar-rail', state.sidebarMode === 'rail');
  workspace?.classList.toggle('sidebar-hidden', state.sidebarMode === 'hidden');
  var btn = dom.sidebarToggle;
  if (btn) {
    btn.innerHTML = state.sidebarMode === 'hidden' ? '&#x203a;' : '&#x2039;';
    btn.setAttribute('aria-label', t(state.sidebarMode === 'full' ? 'collapseNames' : state.sidebarMode === 'rail' ? 'hideChannels' : 'showChannels'));
  }
}
function toggleSidebar() {
  var next = state.sidebarMode === 'full' ? 'rail' : state.sidebarMode === 'rail' ? 'hidden' : 'full';
  setSidebarMode(next, true);
}
async function ensureEpgLoadedForActivePlaylist() {
  var playlist = state.playlists.find(function(p) { return p.id === state.activePlaylistId; });
  if (state.epgSources.length) {
    await reloadEpgSources({ showOnLoad: false });
  }
  if (!state.epg.size && playlist?.text) {
    await autoLoadEpgFromPlaylist(playlist.text);
  }
  if (state.epgVisible) renderGuide();
}
function toggleEpg() {
  state.epgVisible = !state.epgVisible;
  var workspace = document.querySelector('.workspace');
  workspace.classList.toggle('epg-active', state.epgVisible);
  if (dom.epgToggle) {
    dom.epgToggle.classList.toggle('active', state.epgVisible);
    dom.epgToggle.setAttribute('aria-pressed', String(state.epgVisible));
  }
  var panel = dom.guidePanel;
  if (panel) panel.hidden = !state.epgVisible;
  if (state.epgVisible) {
    renderGuide();
    if (getPlatform() === 'android') ensureEpgLoadedForActivePlaylist();
  }
}
function setEpgVisible(visible) {
  if (state.epgVisible !== !!visible) toggleEpg();
}
let guideFocusKey;
const guideWindow = { start: 0, rowHeight: 48, channels: [], view: null };
function renderGuide() {
  guideFocusKey = document.activeElement?.closest('.program')?.dataset.programKey;
  var baseHours = 8 * state.epgZoom;
  var offsetMs = state.epgOffsetHours * 60 * 60 * 1000;
  const start = floorToHalfHour(new Date(Date.now() - 2 * 60 * 60 * 1000 + offsetMs)); const end = new Date(start.getTime() + baseHours * 60 * 60 * 1000); const duration = end - start; const epgQuery = dom.epgSearch?.value.trim().toLowerCase() || ''; const allGuideChannels = filteredChannels().filter((ch) => { if (!epgQuery) return true; const programs = findPrograms(ch).filter((p) => p.stop > start && p.start < end); return ch.name.toLowerCase().includes(epgQuery) || programs.some((p) => p.title.toLowerCase().includes(epgQuery)); }); dom.guideRange.textContent = `${formatTime(start)} - ${formatTime(end)}`;
  const virtual = allGuideChannels.length > 150;
  guideWindow.channels = allGuideChannels;
  const rowStart = virtual ? Math.max(0, Math.min(guideWindow.start, allGuideChannels.length - 1)) : 0;
  const channels = virtual ? allGuideChannels.slice(rowStart, rowStart + 70) : allGuideChannels;
  guideWindow.view = null;
  if (!channels.length) { dom.epgGuide.innerHTML = `<div class="empty-state">${t('noChannels')}</div>`; return; }
  var baseWidth = Math.round(1280 / state.epgZoom); const width = baseWidth; const timeline = document.createElement('div'); timeline.className = 'timeline'; timeline.style.width = `${width + 170}px`;
  const header = document.createElement('div'); header.className = 'timeline-header'; header.innerHTML = `<div class="timeline-corner"></div><div class="time-slots"></div>`; header.querySelector('.time-slots').style.width = `${width}px`;
  for (let cursor = new Date(start); cursor <= end; cursor = new Date(cursor.getTime() + 30 * 60 * 1000)) { const slot = document.createElement('div'); slot.className = 'time-slot'; slot.style.left = `${((cursor - start) / duration) * width}px`; slot.style.width = `${width / 16}px`; slot.textContent = formatTime(cursor); header.querySelector('.time-slots').append(slot); }
  timeline.append(header);
  const view = { start: +start, duration, width, rows: [] };
  if (virtual) { const spacer = document.createElement('div'); spacer.style.height = rowStart * guideWindow.rowHeight + 'px'; spacer.setAttribute('aria-hidden', 'true'); timeline.append(spacer); }
  channels.forEach((channel) => { const row = document.createElement('div'); row.className = 'timeline-row'; row.dataset.channelId = channel.id; row.innerHTML = `<div class="timeline-label"><img alt=""><span>${escapeHtml(channel.name)}</span></div><div class="program-track"></div>`; setLogoImage(row.querySelector('.timeline-label img'), channel); const track = row.querySelector('.program-track'); track.style.width = `${width}px`; const source = findPrograms(channel); const viewRow = { channel, source, line: null, programs: [] }; view.rows.push(viewRow); const programs = source.filter((program) => program.stop > start && program.start < end); if (!programs.length) { const empty = document.createElement('div'); empty.className = 'program'; empty.tabIndex = 0; empty.setAttribute('aria-label', channel.name + ': ' + t('noEpg')); empty.style.left = '8px'; empty.style.width = '160px'; empty.innerHTML = `<strong>${t('noEpg')}</strong>`; if (channel.catchupDays > 0) empty.addEventListener('click', () => openCatchup(channel)); track.append(empty); } else { programs.forEach((program) => { const left = Math.max(0, ((program.start - start) / duration) * width); const right = Math.min(width, ((program.stop - start) / duration) * width); const node = document.createElement('div'); node.className = `program${program.start <= new Date() && program.stop > new Date() ? ' current' : ''}`; node.style.left = `${left}px`; node.style.width = `${Math.max(44, right - left)}px`; node.title = `${program.title} ${formatTime(program.start)}-${formatTime(program.stop)}`; node.dataset.programKey = channel.id + ':' + +program.start; node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', program.title); node.innerHTML = `<strong>${escapeHtml(program.title)}</strong><span>${formatTime(program.start)} - ${formatTime(program.stop)}</span>`; node.addEventListener('click', function() { openProgramDetail(program, channel); }); node.addEventListener('keydown', function(event) { if (isSelectKey(event)) { event.preventDefault(); openProgramDetail(program, channel); } }); track.append(node); viewRow.programs.push({ node, program }); }); }
    const nowLine = document.createElement('div'); nowLine.className = 'now-line'; nowLine.style.left = `${Math.max(0, Math.min(width, ((Date.now() - start.getTime()) / duration) * width))}px`; track.append(nowLine); viewRow.line = nowLine;
    timeline.append(row);
  });
  if (virtual) { const spacer = document.createElement('div'); spacer.style.height = Math.max(0, allGuideChannels.length - rowStart - channels.length) * guideWindow.rowHeight + 'px'; spacer.setAttribute('aria-hidden', 'true'); timeline.append(spacer); }
  dom.epgGuide.replaceChildren(timeline); guideWindow.view = view;
  const firstRow = timeline.querySelector('.timeline-row'); if (firstRow) guideWindow.rowHeight = layoutHeight(firstRow);
  if (guideFocusKey) [...dom.epgGuide.querySelectorAll('.program')].find(node => node.dataset.programKey === guideFocusKey)?.focus({ preventScroll: true });
}
// The minute tick only moves the time line and the highlighted programme. The guide is
// rebuilt when its half-hour window moves on or a row got a different programme source.
function updateGuideTime(now = Date.now()) {
  const view = guideWindow.view;
  const start = +floorToHalfHour(new Date(now - 2 * 60 * 60 * 1000 + state.epgOffsetHours * 60 * 60 * 1000));
  const same = (a, b) => a === b || (!a.length && !b.length);
  if (!view || view.start !== start || !view.rows.every(row => same(row.source, findPrograms(row.channel)))) { renderGuide(); return; }
  const left = `${Math.max(0, Math.min(view.width, ((now - view.start) / view.duration) * view.width))}px`;
  for (const row of view.rows) {
    row.line.style.left = left;
    for (const { node, program } of row.programs) node.classList.toggle('current', program.start <= now && program.stop > now);
  }
}
function programDurationLabel(program) {
  var minutes = Math.max(1, Math.round((program.stop - program.start) / 60000));
  if (minutes < 60) return minutes + ' min';
  var hours = Math.floor(minutes / 60);
  var rest = minutes % 60;
  return rest ? hours + 'h ' + rest + 'm' : hours + 'h';
}
function programDateLabel(program) {
  return new Intl.DateTimeFormat(state.language === 'sk' ? 'sk-SK' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(program.start);
}
function programDetailText(key) {
  const labels = {
    sk: { close: 'Zatvoriť', duration: 'Trvanie', episode: 'Epizóda', category: 'Kategória', date: 'Dátum' },
    en: { close: 'Close', duration: 'Duration', episode: 'Episode', category: 'Category', date: 'Date' }
  };
  return (labels[state.language] || labels.en)[key] || key;
}
// Only the player stage is painted in full screen, so a dialog opened there moves into it.
function hostStageDialog(modal) {
  const stage = stageElement(), host = isStageFullscreen() ? stage : stage?.parentElement;
  if (host && modal.parentElement !== host) host.append(modal);
}
let detailReturnFocus;
function closeProgramDetail() {
  if (!dom.programDetailModal) return;
  dom.programDetailModal.hidden = true;
  dom.programDetailModal.replaceChildren();
  document.querySelector('.content')?.classList.remove('program-detail-active');
  document.querySelectorAll('[data-detail-inert]').forEach(node => { node.removeAttribute('inert'); node.removeAttribute('data-detail-inert'); });
  if (detailReturnFocus?.isConnected) detailReturnFocus.focus(); else focusGuideItem();
}
function openProgramDetail(program, channel) {
  if (!dom.programDetailModal || !program) return;
  detailReturnFocus = document.activeElement;
  hostStageDialog(dom.programDetailModal);
  const stageNodes = dom.programDetailModal.parentElement === stageElement() ? [...stageElement().children].filter(node => node !== dom.programDetailModal) : [stageElement()];
  for (const node of [document.querySelector('.topbar'), dom.sidebar, dom.sidebarToggle, ...stageNodes, dom.guidePanel]) { if (node && !node.inert) { node.setAttribute('inert', ''); node.setAttribute('data-detail-inert', ''); } }
  var modal = dom.programDetailModal;
  var card = document.createElement('article');
  card.className = 'program-detail-card';
  var header = document.createElement('header');
  header.className = 'program-detail-header';
  var time = document.createElement('div');
  time.className = 'program-detail-time';
  time.innerHTML = `<strong>${formatTime(program.start)}</strong><span>–</span><strong>${formatTime(program.stop)}</strong>`;
  var closeBtn = document.createElement('button');
  closeBtn.className = 'program-detail-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', programDetailText('close'));
  closeBtn.addEventListener('click', closeProgramDetail);
  var date = document.createElement('p');
  date.className = 'program-detail-date';
  date.textContent = programDateLabel(program);
  var title = document.createElement('h3');
  title.textContent = program.title;
  var channelLine = document.createElement('p');
  channelLine.className = 'program-detail-channel';
  channelLine.textContent = channel?.name || program.channelName || '';
  header.append(time, closeBtn, date, title, channelLine);
  var body = document.createElement('div');
  body.className = 'program-detail-body';
  var desc = document.createElement('p');
  desc.textContent = program.desc || t('noProgram');
  body.append(desc);
  var meta = document.createElement('dl');
  meta.className = 'program-detail-meta';
  [
    [programDetailText('duration'), programDurationLabel(program)],
    [programDetailText('episode'), program.episode],
    [programDetailText('category'), program.category],
    [programDetailText('date'), program.date]
  ].forEach(function(pair) {
    if (!pair[1]) return;
    var item = document.createElement('div');
    var dt = document.createElement('dt');
    var dd = document.createElement('dd');
    dt.textContent = pair[0];
    dd.textContent = pair[1];
    item.append(dt, dd);
    meta.append(item);
  });
  card.append(header, body);
  if (meta.children.length) card.append(meta);
  const actions = document.createElement('div'); actions.className = 'program-detail-actions';
  if (channel && catchupPrograms(channel).some(item => +item.start === +program.start)) {
    const watch = document.createElement('button'); watch.type = 'button'; watch.className = 'program-detail-watch';
    watch.textContent = +program.stop > Date.now() ? t('watchFromStart') : t('watchArchive');
    watch.addEventListener('click', () => { closeProgramDetail(); playCatchupProgram(channel, program); });
    actions.append(watch);
  }
  if (channel?.catchupDays > 0) {
    const archive = document.createElement('button'); archive.type = 'button'; archive.className = 'program-detail-archive';
    archive.textContent = t('channelArchive');
    archive.addEventListener('click', () => { closeProgramDetail(); openCatchup(channel); });
    actions.append(archive);
  }
  if (actions.children.length) body.append(actions);
  modal.replaceChildren(card);
  modal.hidden = false;
  document.querySelector('.content')?.classList.add('program-detail-active');
  (actions.querySelector('.program-detail-watch') || closeBtn).focus();
}
function openCurrentProgramDetail() {
  var channel = selectedChannel();
  if (!channel) return;
  var program = currentProgram(channel);
  if (program) openProgramDetail(program, channel);
  // Without a guide the archive is still offered by the hour.
  else if (channel.catchupDays > 0) openCatchup(channel);
}
function renderAll() { translateUi(); renderSourceLists(); renderChannels(); if (state.epgVisible) renderGuide(); }

function stopVideoJs() { if (state.videoJsPlayer) { state.videoJsPlayer.pause(); try { state.videoJsPlayer.reset(); } catch {} } }
function stopArtPlayer() { if (state.artPlayer) { try { state.artPlayer.destroy(); } catch {} state.artPlayer = null; } dom.artPlayerHost.style.display = 'none'; }
function stopJPlayer() {
  if (!dom.jPlayerHost) return;
  try { if (state.jPlayerReady && window.jQuery) window.jQuery(dom.jPlayerHost).jPlayer('destroy'); } catch {}
  state.jPlayerReady = false;
  dom.jPlayerHost.innerHTML = '';
  dom.jPlayerHost.style.display = 'none';
}
function destroyHls() {
  if (state.hls) { try { state.hls.destroy(); } catch {} state.hls = null; }
  if (state.mpegtsPlayer) { try { state.mpegtsPlayer.destroy(); } catch {} state.mpegtsPlayer = null; }
  if (state.flvPlayer) { try { state.flvPlayer.destroy(); } catch {} state.flvPlayer = null; }
}
function stopInternalPlayers() { window.TCLVNative?.stopExternal?.().catch(() => {}); globalThis.TCLVAndroidPlayer?.stop(); stopVideoJs(); stopArtPlayer(); stopJPlayer(); destroyHls(); dom.video.pause(); if (dom.qualityControl) dom.qualityControl.hidden = true; }
function showHtmlVideo() { dom.video.style.display = 'block'; dom.artPlayerHost.style.display = 'none'; if (dom.jPlayerHost) dom.jPlayerHost.style.display = 'none'; }
const assetLoads = new Map();
function ensureAsset(id, sources, style) {
  if (assetLoads.has(id)) return assetLoads.get(id);
  const pending = (async function() {
    for (const source of sources) {
      try {
        await new Promise((resolve, reject) => {
          const element = document.createElement(style ? 'link' : 'script');
          if (style) { element.rel = 'stylesheet'; element.href = source; } else element.src = source;
          element.dataset.loaderId = id;
          element.onload = resolve;
          element.onerror = () => { element.remove(); reject(new Error('Asset unavailable')); };
          document.head.append(element);
        });
        return;
      } catch { /* Try the next bundled source. */ }
    }
    throw new Error('Asset could not be loaded');
  })();
  assetLoads.set(id, pending); pending.catch(() => assetLoads.delete(id)); return pending;
}
function ensureScript(id, sources) { return ensureAsset(id, sources, false); }
function ensureStyle(id, sources) { return ensureAsset(id, sources, true); }
async function ensureVideoJs() { if (window.videojs) return; await ensureStyle('videojs-css', ['./vendor/video.js/video-js.min.css']); await ensureScript('videojs-js', ['./vendor/video.js/video.core.min.js']); }
async function ensureArtPlayer() { if (window.Artplayer) return; await ensureScript('artplayer-js', ['./vendor/artplayer/artplayer.js']); }
async function ensureHls() { if (window.Hls) return; await ensureScript('hls-js', ['./vendor/hls.js/hls.min.js']); }
async function ensureMpegts() { if (window.mpegts) return; await ensureScript('mpegts-js', ['./vendor/mpegts.js/mpegts.js']); }
async function ensureFlvJs() { if (window.flvjs) return; await ensureScript('flvjs-js', ['./vendor/flv.js/flv.min.js']); }
async function ensureJPlayer() {
  if (!window.jQuery) await ensureScript('jquery-js', ['./vendor/jquery/jquery.min.js']);
  if (window.jQuery?.fn?.jPlayer) return;
  await ensureScript('jplayer-js', ['./vendor/jplayer/jquery.jplayer.min.js']);
}
var _messageTimer = 0;
function showMessage(message, duration) {
  dom.playerMessage.textContent = message;
  dom.playerMessage.style.display = 'block';
  clearTimeout(_messageTimer);
  var ms = duration != null ? duration : 6000;
  if (ms > 0) _messageTimer = setTimeout(hideMessage, ms);
}
function hideMessage() { clearTimeout(_messageTimer); dom.playerMessage.style.display = 'none'; dom.playerMessage.textContent = ''; }
// A playback failure tells the user what they can do next instead of only text.
function showPlaybackError(message, channel = stallRecovery.channel) {
  showMessage(message, 0);
  const actions = document.createElement('div'); actions.className = 'message-actions';
  const retry = document.createElement('button'); retry.type = 'button'; retry.textContent = t('retry');
  // Retries the exact stream that failed (a catch-up URL stays a catch-up URL).
  retry.addEventListener('click', () => { if (channel) { resetStallRecovery(); playChannel(channel); } });
  const change = document.createElement('button'); change.type = 'button'; change.textContent = t('changePlayer');
  change.addEventListener('click', () => openSettings(dom.playerSelect));
  actions.append(retry, change); dom.playerMessage.append(actions);
  // The info panel must not cover the buttons that solve the problem.
  hideSwitchOverlay();
}
function streamUrl(url) {
  if (needsProxy(url)) return proxyUrl(url);
  if (isBlockedWebStream(url)) throw new Error(t('webStreamHint'));
  return url;
}
function hlsConfig(url, forceProxy) {
  var cfg = {
    enableWorker: true,
    // IPTV restreams rarely use LL-HLS parts; the bookkeeping only costs CPU.
    lowLatencyMode: false,
    liveSyncDurationCount: 3,
    backBufferLength: 30,
    maxBufferLength: 30,
    maxMaxBufferLength: 120,
    maxBufferHole: 0.5,
    fragLoadingTimeOut: 20000,
    fragLoadingMaxRetry: 6,
    fragLoadingRetryDelay: 1000,
    manifestLoadingTimeOut: 15000,
    manifestLoadingMaxRetry: 4,
    manifestLoadingRetryDelay: 1000,
    levelLoadingTimeOut: 15000,
    levelLoadingMaxRetry: 4,
  };
  if (getPlatform() === 'android') {
    // Lower memory/CPU pressure for weak/older Android TV SoCs: a 120s max
    // buffer holds a lot of decoded/queued segment data on a 1GB-RAM box,
    // and low-latency mode's part-manifest bookkeeping isn't useful for
    // typical IPTV restreams anyway.
    cfg.maxMaxBufferLength = 60;
    cfg.maxBufferLength = 20;
    cfg.lowLatencyMode = false;
  }
  if ((forceProxy && canProxyStreams()) || needsProxy(url) || getPlatform() === 'web-https') {
    cfg.xhrSetup = function(xhr, u) {
      if (isBlockedWebStream(u)) throw new Error(t('webStreamHint'));
      if ((forceProxy && canProxyStreams()) || needsProxy(u)) {
        xhr.open('GET', proxyUrl(u), true);
        Object.defineProperty(xhr, 'responseURL', { get: function() { return u; } });
      }
    };
  }
  return cfg;
}
function canUseProxyFallback(url, forceProxy) {
  return !forceProxy && getPlatform() === 'web-https' && canProxyStreams() && /^https?:\/\//i.test(String(url || ''));
}
function tryHlsPlayback(url, forceProxy) {
  destroyHls();
  var hls = new window.Hls(hlsConfig(url, forceProxy));
  var reconnectTimer = null;
  var reconnects = 0, mediaRecoveries = 0;
  state.hls = hls;
  hls.on(window.Hls.Events.ERROR, function(_e, data) {
    if (!data.fatal) return;
    if (state.hls !== hls) return;
    // Decoder/buffer errors are often recoverable in place: first recover, then swap
    // the audio codec (mis-signalled AAC/HE-AAC), before giving up.
    if (data.type === 'mediaError' && mediaRecoveries < 2) {
      if (mediaRecoveries++ === 1) { try { hls.swapAudioCodec(); } catch {} }
      try { hls.recoverMediaError(); return; } catch {}
    }
    // Not a playlist after all (e.g. raw MPEG-TS without an extension): try mpegts.js once.
    if (['manifestParsingError', 'levelEmptyError'].includes(data.details) && window.mpegts?.isSupported?.()) {
      clearTimeout(reconnectTimer); destroyHls(); tryMpegtsPlayback(url); return;
    }
    if (data.type === 'networkError' && canUseProxyFallback(url, forceProxy)) {
      clearTimeout(reconnectTimer);
      destroyHls();
      showMessage(t('reconnecting'));
      tryHlsPlayback(url, true);
      return;
    }
    if (data.type === 'networkError' && reconnects < 3) {
      reconnects++;
      showMessage(t('reconnecting'));
      reconnectTimer = setTimeout(function() {
        if (state.hls === hls) { try { hls.startLoad(); } catch {} }
      }, 2000 * reconnects);
      return;
    }
    clearTimeout(reconnectTimer);
    destroyHls();
    dom.video.removeAttribute('src'); dom.video.load();
    setStreamStatus(state.selectedChannelId, 'error');
    showPlaybackError(data.type === 'networkError' ? streamErrorMsg() : t('codecUnsupported'));
  });
  hls.loadSource(url);
  hls.attachMedia(dom.video);
  hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, function() { applyPreferredTracks(hls); buildQualityMenu(); });
  hls.on(window.Hls.Events.SUBTITLE_TRACKS_UPDATED, function() { applyPreferredTracks(hls); buildQualityMenu(); });
  hls.on(window.Hls.Events.MANIFEST_PARSED, function() {
    reconnects = 0; mediaRecoveries = 0;
    safeAutoplay(dom.video);
    buildQualityMenu();
  });
}
function tryMpegtsPlayback(url, attempt = 0) {
  destroyHls();
  if (!window.mpegts?.isSupported()) { showMessage(t('html5Notice')); return; }
  const player = window.mpegts.createPlayer({ type: 'mpegts', isLive: true, url: streamUrl(url) });
  const channelId = state.selectedChannelId;
  state.mpegtsPlayer = player;
  // mpegts.js reports a dropped connection or a bad segment through ERROR; without a
  // handler a live TS channel simply froze.
  player.on?.(window.mpegts.Events?.ERROR || 'error', function(type) {
    if (state.mpegtsPlayer !== player || state.selectedChannelId !== channelId) return;
    if (attempt < 3) { showMessage(t('reconnecting')); setTimeout(() => { if (state.mpegtsPlayer === player) tryMpegtsPlayback(url, attempt + 1); }, 1500 * (attempt + 1)); return; }
    destroyHls(); setStreamStatus(channelId, 'error');
    showPlaybackError(type === window.mpegts.ErrorTypes?.MEDIA_ERROR ? t('codecUnsupported') : streamErrorMsg());
  });
  player.attachMediaElement(dom.video);
  player.load();
  safeAutoplay(dom.video);
}
// One watchdog for the browser engines (hls.js, mpegts.js, plain <video>): a live
// picture that stops moving while not paused is nudged to the live edge, then
// restarted, a bounded number of times per channel.
const stallRecovery = { channel: null, lastTime: -1, stillSince: 0, movingSince: 0, attempts: 0, timer: 0 };
function resetStallRecovery() { stallRecovery.attempts = 0; stallRecovery.stillSince = 0; stallRecovery.movingSince = 0; stallRecovery.lastTime = -1; }
function startStallWatchdog(channel) {
  window.clearInterval(stallRecovery.timer);
  stallRecovery.channel = channel; resetStallRecovery();
  stallRecovery.timer = setInterval(checkStall, 2000);
}
function checkStall(now = Date.now()) {
  const video = dom.video;
  const channel = stallRecovery.channel;
  if (!channel || state.selectedChannelId !== channel.id || document.hidden) return;
  if (video.paused || video.ended || video.seeking || video.style.display === 'none' || !video.currentSrc && !video.srcObject && !state.hls && !state.mpegtsPlayer) { stallRecovery.stillSince = 0; return; }
  if (video.currentTime !== stallRecovery.lastTime) {
    stallRecovery.lastTime = video.currentTime; stallRecovery.stillSince = 0;
    // A minute of steady playback earns a fresh recovery budget.
    if (!stallRecovery.movingSince) stallRecovery.movingSince = now;
    else if (now - stallRecovery.movingSince > 60000) stallRecovery.attempts = 0;
    return;
  }
  stallRecovery.movingSince = 0;
  if (!stallRecovery.stillSince) { stallRecovery.stillSince = now; return; }
  if (now - stallRecovery.stillSince < 8000) return;
  stallRecovery.stillSince = 0;
  if (stallRecovery.attempts >= 3) return;
  stallRecovery.attempts++;
  showMessage(t('reconnecting'));
  if (stallRecovery.attempts === 1 && state.hls && Number.isFinite(state.hls.liveSyncPosition)) {
    try { video.currentTime = state.hls.liveSyncPosition; state.hls.startLoad(); return; } catch {}
  }
  playChannel(channel, { keepRecovery: true });
}
function tryFlvPlayback(url) {
  destroyHls();
  if (!window.flvjs?.isSupported()) { showMessage(t('html5Notice')); return; }
  state.flvPlayer = window.flvjs.createPlayer({
    type: 'flv',
    isLive: true,
    url: streamUrl(url)
  });
  state.flvPlayer.attachMediaElement(dom.video);
  state.flvPlayer.load();
  safeAutoplay(dom.video);
}
function buildQualityMenu() {
  if (!dom.qualitySelect || !dom.qualityControl) return;
  const native = globalThis.TCLVAndroidPlayer?.active;
  const parent = dom.playerSelect.closest('.settings-body');
  if (parent && dom.qualityControl.parentElement !== parent) parent.append(dom.qualityControl);
  dom.qualityControl.classList.add('settings-quality');
  dom.qualityControl.dataset.label = t('labelQuality'); dom.qualitySelect.setAttribute('aria-label', t('labelQuality'));
  const levels = native ? (state.nativeQualities || []).map(height => ({ height })) : state.hls?.levels || [];
  dom.qualitySelect.replaceChildren();
  const tracks = buildTrackMenus(native ? null : state.hls);
  dom.qualitySelect.hidden = !levels.length;
  if (!levels.length) { dom.qualityControl.hidden = !tracks; return; }
  const auto = document.createElement('option'); auto.value = '-1'; auto.textContent = t('qualityNative'); dom.qualitySelect.append(auto);
  levels.forEach((level, index) => { const option = document.createElement('option'); option.value = String(native ? level.height : index); option.textContent = level.height ? level.height + 'p' : Math.round(level.bitrate / 1000) + ' kbps'; dom.qualitySelect.append(option); });
  dom.qualitySelect.value = String(native ? state.nativeQuality || -1 : state.hls.currentLevel ?? -1); dom.qualityControl.hidden = false;
}
// Audio language and subtitles for hls.js streams (the native Android player offers
// both in its own settings menu). The chosen languages are remembered.
function trackSelect(id, label) {
  let select = document.getElementById(id);
  if (!select) { select = document.createElement('select'); select.id = id; dom.qualityControl.append(select); }
  select.setAttribute('aria-label', t(label)); select.title = t(label);
  return select;
}
function trackLabel(track, index) { return track.name || track.lang || '#' + (index + 1); }
function buildTrackMenus(hls) {
  const audio = trackSelect('audioTrackSelect', 'labelAudioTrack'), subs = trackSelect('subtitleTrackSelect', 'labelSubtitles');
  const audioTracks = hls?.audioTracks || [], subtitleTracks = hls?.subtitleTracks || [];
  audio.replaceChildren(...audioTracks.map((track, index) => new window.Option(trackLabel(track, index), String(index))));
  audio.hidden = audioTracks.length < 2;
  if (!audio.hidden) audio.value = String(hls.audioTrack);
  subs.replaceChildren(new window.Option(t('subtitlesOff'), '-1'), ...subtitleTracks.map((track, index) => new window.Option(trackLabel(track, index), String(index))));
  subs.hidden = !subtitleTracks.length;
  if (!subs.hidden) subs.value = String(hls.subtitleDisplay ? hls.subtitleTrack : -1);
  audio.onchange = () => { if (state.hls !== hls) return; hls.audioTrack = Number(audio.value); safeSet('tclv.audioLang', audioTracks[audio.value]?.lang || ''); };
  subs.onchange = () => {
    if (state.hls !== hls) return;
    const index = Number(subs.value); hls.subtitleDisplay = index >= 0; hls.subtitleTrack = index;
    safeSet('tclv.subtitleLang', index >= 0 ? subtitleTracks[index]?.lang || '' : '');
  };
  return !audio.hidden || !subs.hidden;
}
function applyPreferredTracks(hls) {
  const audioLang = safeGet('tclv.audioLang', ''), subtitleLang = safeGet('tclv.subtitleLang', '');
  const audio = audioLang ? (hls.audioTracks || []).findIndex(track => track.lang === audioLang) : -1;
  if (audio >= 0 && hls.audioTrack !== audio) hls.audioTrack = audio;
  const subtitle = subtitleLang ? (hls.subtitleTracks || []).findIndex(track => track.lang === subtitleLang) : -1;
  hls.subtitleDisplay = subtitle >= 0; if (subtitle >= 0) hls.subtitleTrack = subtitle;
}
// ─── Volume ────────────────────────────────────────────────────────────────
// One level for every built-in player, kept across channel changes and restarts.
// Android's native player and external players use the system volume instead.
const audioLevel = { volume: Math.min(1, Math.max(0, Number(safeGet('tclv.volume', '1')) || 0)), muted: false };
let autoplayMuted = false, volumeOsdTimer = 0;
function rememberAudioLevel(volume, muted) {
  if (!Number.isFinite(volume)) return;
  audioLevel.muted = !!muted;
  if (volume !== audioLevel.volume) { audioLevel.volume = volume; safeSet('tclv.volume', String(Math.round(volume * 100) / 100)); }
}
function applyAudioLevel() {
  const { volume, muted } = audioLevel;
  dom.video.volume = volume;
  if (!autoplayMuted) dom.video.muted = muted;
  if (state.artPlayer) { state.artPlayer.volume = volume; state.artPlayer.muted = muted; }
  if (state.jPlayerReady && window.jQuery) window.jQuery(dom.jPlayerHost).jPlayer('volume', volume).jPlayer(muted ? 'mute' : 'unmute');
}
function changeVolume(delta) {
  if (globalThis.TCLVAndroidPlayer?.active || ['vlc', 'mpv'].includes(state.player)) return;
  if (delta === 0) rememberAudioLevel(audioLevel.volume, !audioLevel.muted);
  else rememberAudioLevel(Math.min(1, Math.max(0, Math.round((audioLevel.volume + delta) * 20) / 20)), false);
  applyAudioLevel(); showVolumeOsd();
}
function showVolumeOsd() {
  const stage = stageElement(); if (!stage) return;
  let osd = document.getElementById('volumeOsd');
  if (!osd) { osd = document.createElement('div'); osd.id = 'volumeOsd'; osd.className = 'volume-osd'; osd.setAttribute('role', 'status'); stage.append(osd); }
  osd.textContent = audioLevel.muted ? t('volumeMuted') : t('volumeLabel') + ' ' + Math.round(audioLevel.volume * 100) + ' %';
  osd.hidden = false; clearTimeout(volumeOsdTimer); volumeOsdTimer = setTimeout(() => { osd.hidden = true; }, 1500);
}
function initVolumeControls() {
  dom.video.addEventListener('volumechange', () => {
    if (autoplayMuted || state.artPlayer) return;
    rememberAudioLevel(dom.video.volume, dom.video.muted);
  });
  stageElement()?.addEventListener('wheel', event => {
    if (event.ctrlKey || !event.deltaY || event.target.closest('select, .art-settings, .program-detail-modal, .catchup-modal')) return;
    event.preventDefault(); changeVolume(event.deltaY < 0 ? 0.05 : -0.05);
  }, { passive: false });
}
let autoplayRun = 0;
function safeAutoplay(videoEl) {
  const run = ++autoplayRun;
  // Muted only to get past autoplay rules; the user's own mute setting returns afterwards.
  const restore = () => { if (run === autoplayRun) { autoplayMuted = false; videoEl.muted = audioLevel.muted; } };
  autoplayMuted = true; videoEl.muted = true;
  var p = videoEl.play();
  if (p && p.then) p.then(function() {
    setTimeout(restore, 200);
  }).catch(function(error) {
    restore();
    // Interrupted by a stop or a channel change, not blocked by the browser.
    if (error?.name === 'AbortError') return;
    showMessage(t('clickToPlay'));
    function onGesture() { videoEl.play().catch(function() {}); document.removeEventListener('click', onGesture); document.removeEventListener('touchstart', onGesture); }
    document.addEventListener('click', onGesture, { once: true });
    document.addEventListener('touchstart', onGesture, { once: true });
  });
}
let nativeQueueVersion = null, nativeQueue = [];
function nativeChannelMetadata(channel, maximum = 48) {
  const now = Date.now();
  const programmes = (maximum > 0 ? findPrograms(channel).filter(p => p.stop > now && p.start < now + 86400000).slice(0, maximum) : [])
    .map(p => ({ title: p.title.slice(0, 512), start: +p.start, stop: +p.stop }));
  return { id: channel.id, name: channel.name, programme: currentProgram(channel)?.title || 'TCLVPlayer', programmes,
    logo: sanitizeLogoUrl(channel.logo) || state.logoResolved[channelLogoCacheKey(channel)] || '' };
}
function refreshNativeMetadata() {
  if (getPlatform() !== 'android' || !globalThis.TCLVAndroidPlayer?.active || nativeQueueVersion?.startsWith('catchup:')) return;
  const channel = selectedChannel();
  if (channel) void globalThis.TCLVAndroidPlayer.metadata(nativeChannelMetadata(channel)).catch(() => {});
}
async function playNativeAndroid(channel) {
  stopVideoJs(); stopArtPlayer(); stopJPlayer(); destroyHls(); dom.video.pause(); dom.video.removeAttribute('src'); dom.video.load();
  dom.video.style.display = 'none';
  const isLiveChannel = state.channels.some(ch => ch.id === channel.id && ch.url === channel.url);
  // Locked channels stay out of the native queue so channel up/down cannot reach them.
  const queue = isLiveChannel ? filteredChannels().filter(ch => ch.id === channel.id || !isParentalLocked(ch)) : [channel];
  try {
    const version = (isLiveChannel ? state.activePlaylistId + ':' + playlistGeneration + (state.favoritesFirst ? ':fav' + favoritesVersion : '') : 'catchup:' + hashCode(channel.url)) + (parentalConfig() && !parentalUnlocked ? ':locked' : '');
    if (nativeQueueVersion !== version) {
      // Bound background programme metadata even for unusually large playlists.
      let budget = 16000;
      const selected = nativeChannelMetadata(channel); budget -= selected.programmes.length;
      nativeQueue = queue.map(ch => {
        const metadata = ch.id === channel.id ? selected : nativeChannelMetadata(ch, Math.max(0, Math.min(48, budget)));
        if (ch.id !== channel.id) budget -= metadata.programmes.length;
        return { ...metadata, url: ch.url, type: nativeStreamType(ch.url) };
      }); nativeQueueVersion = version;
    }
    await globalThis.TCLVAndroidPlayer.start(channel, nativeQueue, version);
    refreshNativeMetadata();
    buildQualityMenu(); hideMessage();
  } catch { setStreamStatus(channel.id, 'error'); showMessage(t('streamUnavailable')); }
}
async function playExternalAndroid(channel) {
  if (!window.Capacitor?.Plugins?.TCLVPlayer) { playHtml5(channel); return; }
  stopInternalPlayers();
  var playerName = state.player;
  try {
    setStreamStatus(channel.id, 'ok');
    await window.Capacitor.Plugins.TCLVPlayer.openExternalPlayer({ player: playerName, url: channel.url });
  } catch {
    setStreamStatus(channel.id, 'error');
    syncAndroidPlaybackActive(false);
    playHtml5(channel);
  }
}
async function playExternalDesktop(channel) {
  if (!window.TCLVNative?.openExternal) { showMessage(t('optionalMissing')); return; }
  try {
    stopInternalPlayers();
    await window.TCLVNative.openExternal(state.player, channel.url);
    setStreamStatus(channel.id, 'ok');
  } catch (e) { showMessage(e.message || streamErrorMsg()); }
}
async function playHtml5(channel) {
  stopInternalPlayers(); showHtmlVideo();
  dom.video.removeAttribute('src'); dom.video.load();
  applyAudioLevel();
  var type = getStreamType(channel.url);
  if (type === 'rtmp' || type === 'rtsp') { showMessage(t('rtmpUnsupported')); return; }
  try {
    if (type === 'ts') {
      await ensureMpegts();
      if (window.mpegts?.isSupported()) { tryMpegtsPlayback(channel.url); return; }
    }
    if (type === 'hls') {
      if (dom.video.canPlayType('application/vnd.apple.mpegurl') && !needsProxy(channel.url)) {
        dom.video.src = channel.url; safeAutoplay(dom.video); return;
      }
      await ensureHls();
      if (window.Hls?.isSupported()) { tryHlsPlayback(channel.url); return; }
    }
    var finalUrl = streamUrl(channel.url);
    dom.video.src = finalUrl;
    dom.video.addEventListener('canplay', function() { safeAutoplay(dom.video); }, { once: true });
    dom.video.addEventListener('error', function() { showPlaybackError(dom.video.error?.code === 4 ? t('codecUnsupported') : streamErrorMsg()); }, { once: true });
    dom.video.load();
  } catch { showMessage(t('html5Notice')); }
}
async function playVideoJs(channel) {
  var type = getStreamType(channel.url);
  if (type === 'rtmp' || type === 'rtsp') { showMessage(t('rtmpUnsupported')); return; }
  try {
    // Stop every other engine (hls.js, jPlayer, native Android, VLC/mpv) so two never play at once.
    stopInternalPlayers(); showHtmlVideo(); await ensureVideoJs(); applyAudioLevel();
    if (type === 'hls' && !dom.video.canPlayType('application/vnd.apple.mpegurl')) await ensureHls();
    if (!state.videoJsPlayer) {
      // Video.js fullscreen would only cover its own element; use the player stage so
      // the info panel shows and channel changes keep it.
      state.videoJsPlayer = window.videojs(dom.video, { autoplay: true, controls: true, liveui: true, fluid: false, userActions: { doubleClick: () => toggleStageFullscreen() } });
      const fullscreenToggle = state.videoJsPlayer.getChild?.('ControlBar')?.getChild?.('FullscreenToggle');
      if (fullscreenToggle) fullscreenToggle.handleClick = () => toggleStageFullscreen();
    }
    if (type === 'hls' && window.Hls?.isSupported() && !dom.video.canPlayType('application/vnd.apple.mpegurl')) {
      var startVideoJsHls = function(forceProxy) {
        destroyHls();
        var hls = new window.Hls(hlsConfig(channel.url, forceProxy));
        state.hls = hls;
        hls.on(window.Hls.Events.ERROR, function(_e, data) {
          if (!data.fatal) return;
          if (state.hls === hls) destroyHls();
          if (data.type === 'networkError' && canUseProxyFallback(channel.url, forceProxy)) { showMessage(t('reconnecting')); startVideoJsHls(true); return; }
          dom.video.removeAttribute('src'); dom.video.load(); setStreamStatus(channel.id, 'error'); showMessage(streamErrorMsg());
        });
        hls.loadSource(channel.url);
        hls.attachMedia(state.videoJsPlayer.tech({ IWillNotUseThisInPlugins: true }).el());
        hls.on(window.Hls.Events.MANIFEST_PARSED, function() { state.videoJsPlayer.play()?.catch?.(function() {}); buildQualityMenu(); });
      };
      startVideoJsHls(false);
    } else {
      state.videoJsPlayer.src({ src: streamUrl(channel.url), type: guessMimeType(channel.url) });
      state.videoJsPlayer.play()?.catch?.(() => showMessage(t('html5Notice')));
    }
  } catch (error) { showMessage(`${t('optionalMissing')} ${error.message || ''}`.trim()); }
}
async function playFlvJs(channel) {
  var type = getStreamType(channel.url);
  if (type === 'rtmp' || type === 'rtsp') { showMessage(t('rtmpUnsupported')); return; }
  try {
    stopInternalPlayers(); showHtmlVideo();
    dom.video.removeAttribute('src'); dom.video.load();
    applyAudioLevel();
    if (type === 'hls') { await playHtml5(channel); return; }
    if (type === 'ts') { await ensureMpegts(); if (window.mpegts?.isSupported()) { tryMpegtsPlayback(channel.url); return; } }
    if (type === 'flv') { await ensureFlvJs(); tryFlvPlayback(channel.url); return; }
    dom.video.src = streamUrl(channel.url);
    dom.video.addEventListener('canplay', function() { safeAutoplay(dom.video); }, { once: true });
    dom.video.load();
  } catch (error) { showMessage(`${t('optionalMissing')} ${error.message || ''}`.trim()); }
}
async function playJPlayer(channel) {
  var type = getStreamType(channel.url);
  if (type === 'rtmp' || type === 'rtsp') { showMessage(t('rtmpUnsupported')); return; }
  if (type === 'hls' || type === 'ts' || type === 'flv') { await playHtml5(channel); return; }
  try {
    stopInternalPlayers();
    await ensureJPlayer();
    dom.video.removeAttribute('src'); dom.video.load();
    dom.video.style.display = 'none';
    dom.artPlayerHost.style.display = 'none';
    dom.jPlayerHost.style.display = 'block';
    var $host = window.jQuery(dom.jPlayerHost);
    $host.jPlayer({
      ready: function() {
        state.jPlayerReady = true;
        var media = {};
        var finalUrl = streamUrl(channel.url);
        if (type === 'webm') { media.webmv = finalUrl; }
        else { media.m4v = finalUrl; }
        $host.jPlayer('setMedia', media).jPlayer('play');
        setStreamStatus(channel.id, 'ok');
      },
      error: function() {
        setStreamStatus(channel.id, 'error');
        showMessage(streamErrorMsg());
      },
      supplied: 'm4v, webmv, m3u8v',
      solution: 'html',
      cssSelectorAncestor: '',
      size: { width: '100%', height: '100%' },
      useStateClassSkin: false,
      autoBlur: false,
      smoothPlayBar: true,
      keyEnabled: false,
      volume: audioLevel.volume, muted: audioLevel.muted
    });
  } catch (error) { showMessage(`${t('optionalMissing')} ${error.message || ''}`.trim()); }
}
async function playArtPlayer(channel) {
  var type = getStreamType(channel.url);
  if (type === 'rtmp' || type === 'rtsp') { showMessage(t('rtmpUnsupported')); return; }
  try {
    stopInternalPlayers(); await ensureArtPlayer();
    if (type === 'hls') await ensureHls();
    if (type === 'ts' || type === 'flv') await ensureMpegts();
    dom.video.pause(); dom.video.removeAttribute('src'); dom.video.load();
    dom.video.style.display = 'none'; dom.artPlayerHost.style.display = 'block';
    var customType = (type === 'hls' && window.Hls?.isSupported()) ? {
      m3u8: function(videoEl) {
        var startArtHls = function(forceProxy) {
          destroyHls();
          var hls = new window.Hls(hlsConfig(channel.url, forceProxy));
          state.hls = hls;
          hls.on(window.Hls.Events.ERROR, function(_e, data) {
            if (!data.fatal) return;
            if (state.hls === hls) destroyHls();
            if (data.type === 'networkError' && canUseProxyFallback(channel.url, forceProxy)) { showMessage(t('reconnecting')); startArtHls(true); return; }
            stopArtPlayer(); showHtmlVideo(); setStreamStatus(channel.id, 'error'); showMessage(streamErrorMsg());
          });
          hls.loadSource(channel.url);
          hls.attachMedia(videoEl);
          hls.on(window.Hls.Events.MANIFEST_PARSED, function() { buildQualityMenu(); });
        };
        startArtHls(false);
      }
    } : (type === 'ts' || type === 'flv') && window.mpegts?.isSupported() ? {
      // Browsers cannot play MPEG-TS or FLV natively; ArtPlayer needs MSE here.
      mpegts: function(videoEl, url) {
        destroyHls();
        var player = window.mpegts.createPlayer({ type: type === 'flv' ? 'flv' : 'mpegts', isLive: true, url: url });
        state.mpegtsPlayer = player;
        player.on(window.mpegts.Events.ERROR, function() {
          if (state.mpegtsPlayer === player && state.selectedChannelId === channel.id) setStreamStatus(channel.id, 'error');
        });
        player.attachMediaElement(videoEl);
        player.load();
      }
    } : undefined;
    var artType = type === 'hls' ? 'm3u8' : customType?.mpegts ? 'mpegts' : '';
    if (state.artPlayer) { try { state.artPlayer.destroy(); } catch {} state.artPlayer = null; }
    // ArtPlayer is recreated on every channel change, so its own fullscreen would end
    // with each switch. Its button and double-click use the player stage instead.
    state.artPlayer = new window.Artplayer({ container: dom.artPlayerHost, url: streamUrl(channel.url), type: artType, customType: customType || {}, autoplay: true, isLive: true, muted: audioLevel.muted, volume: audioLevel.volume, setting: true, fullscreen: false, fullscreenWeb: false,
      controls: [{ name: 'stage-fullscreen', position: 'right', index: 70, tooltip: t('fullscreen'), html: STAGE_FULLSCREEN_ICON, click: toggleStageFullscreen }] });
    state.artPlayer.on?.('dblclick', toggleStageFullscreen);
    if (state.artPlayer?.on) {
      ['ready', 'play', 'playing', 'video:playing', 'video:loadeddata', 'video:canplay'].forEach(function(eventName) {
        state.artPlayer.on(eventName, function() {
          if (state.selectedChannelId === channel.id) setStreamStatus(channel.id, 'ok');
        });
      });
      ['error', 'video:error'].forEach(function(eventName) {
        state.artPlayer.on(eventName, function() {
          if (state.selectedChannelId === channel.id) setStreamStatus(channel.id, 'error');
        });
      });
      state.artPlayer.on('ready', function() {
        if (state.artPlayer) {
          const art = state.artPlayer;
          applyAudioLevel();
          art.on('video:volumechange', () => { if (state.artPlayer === art) rememberAudioLevel(art.volume, art.muted); });
        }
      });
    }
  } catch (error) { showMessage(`${t('optionalMissing')} ${error.message || ''}`.trim()); }
}
function setPlayerActive(active) {
  var stage = document.querySelector('.player-stage');
  if (stage) stage.classList.toggle('no-video', !active);
  syncAndroidPlaybackActive(active);
}
let playbackGeneration = 0;
// ─── Parental lock ─────────────────────────────────────────────────────────
// Channels whose name or group contains a configured word need the PIN once per
// app session. Only a salted hash of the PIN is stored; this is a local deterrent,
// not access control.
let parentalUnlocked = false;
// Asked for every channel, so the stored lock is read once and again only after a change.
let parentalCache;
function parentalConfig() {
  if (parentalCache === undefined) {
    try { const value = JSON.parse(safeGet('tclv.parental', 'null')); parentalCache = value?.hash && Array.isArray(value.words) ? value : null; } catch { parentalCache = null; }
  }
  return parentalCache;
}
function storeParentalConfig(value) { safeSet('tclv.parental', value); parentalCache = undefined; }
function isParentalLocked(channel) {
  const config = parentalConfig();
  if (!config || parentalUnlocked || !channel) return false;
  const haystack = (channel.name + ' ' + (channel.group || '')).toLowerCase();
  return config.words.some(word => word && haystack.includes(word));
}
async function hashPin(pin, salt) {
  const data = new globalThis.TextEncoder().encode(salt + ':' + pin);
  if (globalThis.crypto?.subtle) return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', data))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return String(hashCode(salt + ':' + pin));
}
async function saveParentalLock() {
  const pin = dom.parentalPin.value.trim();
  const words = dom.parentalWords.value.split(',').map(word => word.trim().toLowerCase()).filter(Boolean).slice(0, 30);
  if (!pin) { storeParentalConfig(''); parentalUnlocked = false; nativeQueueVersion = ''; showMessage(t('parentalOff')); return; }
  if (!/^\d{4,8}$/.test(pin) || !words.length) { showMessage(t('parentalInvalid')); return; }
  const salt = Math.random().toString(36).slice(2);
  storeParentalConfig(JSON.stringify({ salt, hash: await hashPin(pin, salt), words }));
  dom.parentalPin.value = ''; parentalUnlocked = false; nativeQueueVersion = '';
  showMessage(t('parentalOn'));
}
function askParentalPin() {
  return new Promise(resolve => {
    const previous = document.activeElement;
    const dialog = document.createElement('div'); dialog.className = 'pin-dialog'; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
    const box = document.createElement('form'); box.className = 'pin-box';
    const label = document.createElement('label'); label.textContent = t('parentalAsk');
    const input = document.createElement('input'); input.type = 'password'; input.inputMode = 'numeric'; input.autocomplete = 'off'; input.maxLength = 8;
    label.append(input);
    const ok = document.createElement('button'); ok.type = 'submit'; ok.textContent = 'OK';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = t('cancel');
    const buttons = document.createElement('div'); buttons.className = 'message-actions'; buttons.append(ok, cancel);
    box.append(label, buttons); dialog.append(box); document.body.append(dialog);
    const finish = result => { dialog.remove(); if (previous?.isConnected) previous.focus(); resolve(result); };
    box.addEventListener('submit', async event => {
      event.preventDefault();
      const config = parentalConfig();
      if (config && await hashPin(input.value.trim(), config.salt) === config.hash) { parentalUnlocked = true; nativeQueueVersion = ''; finish(true); }
      else { input.value = ''; input.setAttribute('aria-invalid', 'true'); label.firstChild.textContent = t('parentalWrong'); input.focus(); }
    });
    cancel.addEventListener('click', () => finish(false));
    // Keep remote keys inside the dialog: arrows move between the field and buttons, Back cancels.
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      const items = [input, ok, cancel], index = items.indexOf(document.activeElement);
      if (['Escape', 'GoBack', 'BrowserBack'].includes(event.key)) { event.preventDefault(); finish(false); }
      else if (['ArrowDown', 'ArrowRight'].includes(event.key) && !(event.target === input && event.key === 'ArrowRight' && event.isTrusted)) { event.preventDefault(); items[Math.min(items.length - 1, index + 1)].focus(); }
      else if (['ArrowUp', 'ArrowLeft'].includes(event.key) && !(event.target === input && event.key === 'ArrowLeft' && event.isTrusted)) { event.preventDefault(); items[Math.max(0, index - 1)].focus(); }
      else if (event.key === 'Enter' && event.target !== input && event.target !== ok) { event.preventDefault(); event.target.click(); }
    });
    input.focus();
  });
}
// ─── Fullscreen ──────────────────────────────────────────────────────────────
// The whole player stage goes fullscreen, not the <video> element: switching
// channels replaces the video source (which used to drop a video-element
// fullscreen) and the channel/EPG info panel lives next to the video.
const STAGE_FULLSCREEN_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
function stageElement() { return document.querySelector('.player-stage'); }
// The Android shell (Capacitor) refuses web full screen right away, so there the stage
// is stretched over the whole app instead.
function isAppFullscreen() { return document.documentElement.classList.contains('app-fullscreen'); }
function setAppFullscreen(on) {
  if (on === isAppFullscreen()) return;
  document.documentElement.classList.toggle('app-fullscreen', on);
  globalThis.TCLVAndroidPlayer?.scheduleBounds(); revealStageChrome();
  if (!isTv()) return;
  if (!on) { hideSwitchOverlay(); focusSelectedChannel(); return; }
  focusStage();
  const channel = state.channels.find(ch => ch.id === state.selectedChannelId);
  if (channel) showSwitchOverlay(channel);
}
function focusStage() { const stage = stageElement(); stage.tabIndex = -1; stage.focus({ preventScroll: true }); }
function exitStageFullscreen() {
  if (isAppFullscreen()) setAppFullscreen(false);
  else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
function isStageFullscreen() { const stage = stageElement(); return !!stage && (document.fullscreenElement === stage || isAppFullscreen()); }
function toggleStageFullscreen() {
  const stage = stageElement();
  if (!stage) return;
  if (document.fullscreenElement || isAppFullscreen()) { exitStageFullscreen(); return; }
  if (getPlatform() === 'android') { setAppFullscreen(true); return; }
  stage.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {});
}
let stageChromeTimer = 0;
function revealStageChrome() {
  const stage = stageElement(); if (!stage) return;
  stage.classList.add('show-chrome'); clearTimeout(stageChromeTimer);
  stageChromeTimer = setTimeout(() => stage.classList.remove('show-chrome'), 2500);
  revealWorkspaceChrome();
}
// The channel-list handle at the edge of the picture shrinks to a thin strip after
// a moment without pointer activity, like the player's own controls, and comes
// back on mouse movement.
let workspaceChromeTimer = 0;
function revealWorkspaceChrome() {
  const workspace = document.querySelector('.workspace'); if (!workspace) return;
  workspace.classList.remove('controls-idle'); clearTimeout(workspaceChromeTimer);
  workspaceChromeTimer = setTimeout(() => workspace.classList.add('controls-idle'), 2500);
}
// Players with their own control bar (ArtPlayer, Video.js) already offer a fullscreen
// button that uses the stage; the overlay button would be a duplicate there.
function syncStagePlayer() { const stage = stageElement(); if (stage) stage.dataset.player = state.player || ''; }
function initStageFullscreen() {
  const stage = stageElement(); if (!stage) return;
  document.getElementById('stageFullscreen')?.addEventListener('click', toggleStageFullscreen);
  dom.video.addEventListener('dblclick', event => { event.preventDefault(); toggleStageFullscreen(); });
  stage.addEventListener('mousemove', revealStageChrome);
  const workspace = document.querySelector('.workspace');
  for (const type of ['mousemove', 'pointerdown', 'touchstart']) workspace?.addEventListener(type, revealWorkspaceChrome, { passive: true });
  revealWorkspaceChrome(); syncStagePlayer();
  document.addEventListener('fullscreenchange', () => {
    // A platform that still fullscreens the bare <video> (its own control) is moved to the stage.
    if (document.fullscreenElement === dom.video) { document.exitFullscreen().then(() => stage.requestFullscreen()).catch(() => {}); return; }
    revealStageChrome();
  });
}
// ─── Sleep timer ───────────────────────────────────────────────────────────
let sleepTimer = 0, sleepWarning = 0;
function setSleepTimer(minutes) {
  clearTimeout(sleepTimer); clearTimeout(sleepWarning);
  if (!minutes) return;
  const ms = minutes * 60000;
  sleepWarning = setTimeout(() => {
    showMessage(t('sleepSoon'), 0);
    const actions = document.createElement('div'); actions.className = 'message-actions';
    const keep = document.createElement('button'); keep.type = 'button'; keep.textContent = t('keepWatching');
    keep.addEventListener('click', () => { hideMessage(); setSleepTimer(minutes); });
    actions.append(keep); dom.playerMessage.append(actions); keep.focus();
  }, Math.max(0, ms - 60000));
  sleepTimer = setTimeout(() => {
    stopInternalPlayers(); setPlayerActive(false); showMessage(t('sleepDone'), 0);
    if (dom.sleepTimerSelect) { dom.sleepTimerSelect.value = '0'; syncCustomSelects(); }
  }, ms);
}
function applyTextSize(scale) {
  const value = ['1', '1.2', '1.4'].includes(String(scale)) ? String(scale) : '1';
  document.documentElement.style.setProperty('zoom', value === '1' ? '' : value);
  // Viewport units ignore the zoom, so the layout divides them by this factor.
  document.documentElement.style.setProperty('--ui-zoom', value);
  safeSet('tclv.textSize', value);
}
async function playChannel(channel, options = {}) {
  syncStagePlayer();
  if (isParentalLocked(channel)) {
    stopInternalPlayers(); setPlayerActive(false);
    if (!await askParentalPin()) { showMessage(t('parentalLocked')); return; }
  }
  const run = ++playbackGeneration;
  if (!options.keepRecovery || stallRecovery.channel?.url !== channel.url) startStallWatchdog(channel);
  const player = state.player;
  if (!['native', 'vlc', 'mpv'].includes(player)) {
    try {
      if (player === 'videojs') await ensureVideoJs();
      if (player === 'artplayer') await ensureArtPlayer();
      if (player === 'jplayer') await ensureJPlayer();
      const type = getStreamType(channel.url);
      if (type === 'hls') await ensureHls();
      if (type === 'ts') await ensureMpegts();
      if (type === 'flv' && player === 'flvjs') await ensureFlvJs();
    } catch { if (run === playbackGeneration) showMessage(t('optionalMissing')); return; }
    if (run !== playbackGeneration) return;
  }
  if (isBlockedWebStream(channel.url)) {
    stopInternalPlayers();
    dom.video.removeAttribute('src'); dom.video.load();
    setPlayerActive(false);
    setStreamStatus(channel.id, 'error');
    showMessage(t('webStreamHint'), 0);
    return;
  }
  hideMessage(); updateMediaSession(); safeSet('tclv.lastChannel', channel.id); safeSet('tclv.lastChannel.' + state.activePlaylistId, channel.id); setPlayerActive(true);
  delete state.streamStatus[channel.id]; updateChannelStatusDot(channel.id);
  var expectedId = channel.id;
  bindVideoStatusEvents(dom.video, expectedId);
  if (state.player === 'native') {
    if (getPlatform() === 'android') return playNativeAndroid(channel);
    return playHtml5(channel);
  }
  if (state.player === 'mpv' || state.player === 'vlc') {
    if (getPlatform() === 'android') return playExternalAndroid(channel);
    if (getPlatform() === 'electron') return playExternalDesktop(channel);
    state.player = fallbackPlayer(getPlatform()); saveCurrentPlayer(); dom.playerSelect.value = state.player; syncCustomSelects();
  }
  if (state.player === 'videojs') return playVideoJs(channel);
  if (state.player === 'artplayer') return playArtPlayer(channel);
  if (state.player === 'flvjs') return playFlvJs(channel);
  if (state.player === 'jplayer') return playJPlayer(channel);
  return playHtml5(channel);
}
function showSwitchOverlay(channel) {
  const now = new Date(), program = currentProgram(channel, now), next = nextProgram(channel, now);
  const add = (parent, tag, className, text) => { const node = document.createElement(tag); node.className = className; if (text !== undefined) node.textContent = text; parent.append(node); return node; };
  const number = document.createElement('div'); number.className = 'switch-number';
  add(number, 'strong', '', channelNumberOf(channel)); add(number, 'span', '', t('channelLabel'));
  const img = document.createElement('img');
  setLogoImage(img, channel);
  const details = document.createElement('div'); details.className = 'switch-details';
  add(details, 'h2', 'switch-name', (state.favorites.has(channel.id) ? '★ ' : '') + channel.name);
  add(details, 'p', 'switch-title', program?.title || t('noProgram'));
  if (program) {
    add(add(details, 'div', 'switch-progress'), 'span', '').style.width = progress(program, now) + '%';
    add(details, 'p', 'switch-time', `${formatTime(program.start)} – ${formatTime(program.stop)} · ${t('minutesLeft').replace('{n}', Math.max(1, Math.ceil((program.stop - now) / 60000)))}`);
  }
  const upcoming = document.createElement('div'); upcoming.className = 'switch-next'; upcoming.hidden = !next;
  if (next) { add(upcoming, 'span', '', t('next')); add(upcoming, 'strong', '', next.title); add(upcoming, 'span', '', `${t('fromTime')} ${formatTime(next.start)}`); }
  const infoButton = document.createElement('button');
  infoButton.className = 'program-info-button';
  infoButton.type = 'button';
  infoButton.textContent = 'i';
  infoButton.title = t('infoLabel');
  infoButton.setAttribute('aria-label', t('infoLabel'));
  infoButton.addEventListener('click', function(event) {
    event.stopPropagation();
    openCurrentProgramDetail();
  });
  dom.switchOverlay.replaceChildren(number, img, details, upcoming, infoButton);
  dom.switchOverlay.classList.add('show');
  clearTimeout(state.overlayTimer);
  // Stays while its button is focused, so a remote does not lose its position.
  const expire = () => { if (dom.switchOverlay.contains(document.activeElement)) state.overlayTimer = setTimeout(expire, 2000); else hideSwitchOverlay(); };
  state.overlayTimer = setTimeout(expire, 5200);
}
function hideSwitchOverlay() {
  const focused = dom.switchOverlay.contains(document.activeElement);
  clearTimeout(state.overlayTimer); dom.switchOverlay.classList.remove('show');
  if (focused) { if (isAppFullscreen()) focusStage(); else focusSelectedChannel(); }
}
function selectChannel(id) { const channel = state.channels.find((item) => item.id === id); if (!channel) return; if (state.selectedChannelId && state.selectedChannelId !== id && !(state.multiview && state.mvSlot === 1)) state.previousChannelId = state.selectedChannelId; if (state.multiview && state.mvSlot === 1) { state.mvChannel1 = channel; playInSlot1(channel); updateChannelSelectionUi(); return; } state.selectedChannelId = id; playChannel(channel); showSwitchOverlay(channel); updateChannelSelectionUi(); requestAnimationFrame(() => { const active = dom.channelGrid.querySelector('.channel-card.active'); active?.scrollIntoView({ block: 'nearest', behavior: getPlatform() === 'android' ? 'instant' : 'smooth' }); }); }
function isNativePlatform() { return !!(window.TCLVNative || window.Capacitor); }
function getPlatform() {
  if (window.TCLVNative) return 'electron';
  if (window.Capacitor) return 'android';
  if (location.protocol === 'https:') return 'web-https';
  return 'web-http';
}
function needsProxy(url) {
  var platform = getPlatform();
  if (platform === 'electron' || platform === 'android' || platform === 'web-http') return false;
  return canProxyStreams() && isMixedContent(url);
}
// Thin wrappers keep the global names used by the web bridge and tests (lib/playback.js).
function nativeStreamType(url) { return globalThis.TCLVPlayback.nativeStreamType(url); }
function getStreamType(url) { return globalThis.TCLVPlayback.getStreamType(url); }
function guessMimeType(url) { return globalThis.TCLVPlayback.guessMimeType(url); }
function buildCatchupUrl(channel, start, duration, now) { return globalThis.TCLVPlayback.buildCatchupUrl(channel, start, duration, now); }
function compareVersions(a, b) { return globalThis.TCLVPlayback.compareVersions(a, b); }
function normalizeChannelName(value) { return globalThis.TCLVPlayback.normalizeChannelName(value); }
function isMixedContent(url) { return location.protocol === 'https:' && String(url || '').startsWith('http://'); }
function usingVercelProxy() {
  if (isNativePlatform() || !state.corsProxy) return false;
  try { return new URL(state.corsProxy, location.origin).pathname === '/api/proxy'; } catch { return false; }
}
function canProxyStreams() {
  if (isNativePlatform() || !state.corsProxy) return false;
  try {
    var url = new URL(state.corsProxy, location.origin);
    return ['http:', 'https:'].includes(url.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.pathname === '/proxy';
  } catch { return false; }
}
function isBlockedWebStream(url) {
  if (isNativePlatform()) return false;
  try {
    var parsed = new URL(url, location.origin);
    if (parsed.origin === location.origin && ['/api/proxy', '/api/stream'].includes(parsed.pathname)) return true;
  } catch {}
  return getPlatform() === 'web-https' && isMixedContent(url) && !canProxyStreams();
}
function streamErrorMsg() { return t('streamUnavailable') + (!isNativePlatform() ? ' ' + t('webStreamHint') : ''); }
function proxyUrl(url) { if (isNativePlatform() || !state.corsProxy) return url; return state.corsProxy + encodeURIComponent(url); }
function normalizeDownloadUrl(url) {
  var raw = String(url || '').trim();
  try {
    var parsed = new URL(raw);
    var host = parsed.hostname.toLowerCase();
    if (host === 'drive.google.com') {
      var fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      var id = fileMatch?.[1] || parsed.searchParams.get('id');
      if (id) return 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id);
    }
    if (host === 'www.dropbox.com' || host === 'dropbox.com') {
      parsed.hostname = 'dl.dropboxusercontent.com';
      parsed.searchParams.delete('dl');
      parsed.searchParams.delete('raw');
      return parsed.toString();
    }
  } catch {}
  return raw;
}
function sourceNameFromUrl(url, fallback) {
  try {
    var parsed = new URL(url);
    var driveId = parsed.pathname.match(/\/file\/d\/([^/]+)/)?.[1] || parsed.searchParams.get('id');
    if (parsed.hostname.includes('drive.google.com') && driveId) return 'Google Drive ' + driveId.slice(0, 8);
    var name = decodeURIComponent((parsed.pathname.split('/').pop() || '').trim());
    return name || fallback;
  } catch { return fallback; }
}
function playlistTypeFromSource(source, text) {
  var lowered = String(source || '').toLowerCase();
  if (lowered.includes('.xspf') || /<(?:[\w.-]+:)?playlist\b/.test(String(text || ''))) return 'xspf';
  return 'm3u';
}
async function decodeGzipBase64(base64) {
  var binary = globalThis.atob(base64);
  var bytes = new Uint8Array(binary.length);
  for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new globalThis.TextDecoder().decode(bytes);
  if (typeof DecompressionStream === 'undefined') throw new Error('Update Android System WebView to read gzip sources');
  var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new globalThis.TextDecoder().decode(await sourceBytes(new Response(stream)));
}
async function fetchViaCapacitorHttp(url, options = {}) {
  var isGz = /\.gz$/i.test(new URL(url).pathname);
  var response = await window.Capacitor.Plugins.CapacitorHttp.request({
    url: url,
    method: 'GET',
    responseType: isGz ? 'blob' : 'text', connectTimeout: 15000, readTimeout: 45000,
    headers: options.forceReload ? { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } : {}
  });
  if (response.status && (response.status < 200 || response.status >= 400)) {
    throw new Error(response.status + ' ' + (response.url || url));
  }
  if (typeof response.data === 'string' && response.data.length > 64 * 1024 * 1024) throw new Error('Source exceeds 64 MiB');
  if (isGz) return decodeGzipBase64(response.data);
  return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
}
var WEB_SOURCE_CACHE = 'tclv.sources.v1';
var MAX_WEB_SOURCE_CACHE_BYTES = 8 * 1024 * 1024;
var MAX_WEB_SOURCE_CACHE_ENTRIES = 8;
var webSourceMemory = new Map();
var pendingWebSources = new Map();
async function sourceCacheKey(url) {
  if (!window.caches || !window.crypto?.subtle) return null;
  var digest = await window.crypto.subtle.digest('SHA-256', new globalThis.TextEncoder().encode(url));
  var hash = Array.from(new Uint8Array(digest)).map(function(byte) { return byte.toString(16).padStart(2, '0'); }).join('');
  return location.origin + '/.tclv-source-cache/' + hash;
}
async function readWebSourceCache(url) {
  var cached = webSourceMemory.get(url);
  if (cached && cached.expires > Date.now()) return cached.text;
  webSourceMemory.delete(url);
  try {
    var key = await sourceCacheKey(url);
    if (!key) return null;
    var cache = await window.caches.open(WEB_SOURCE_CACHE);
    var response = await cache.match(key);
    if (!response) return null;
    var expires = Number(response.headers.get('X-TCLV-Expires'));
    if (expires <= Date.now() || !expires) { await cache.delete(key); return null; }
    var text = await response.text();
    rememberWebSource(url, { text: text, expires: expires });
    return text;
  } catch { return null; }
}
function rememberWebSource(url, entry) {
  webSourceMemory.delete(url);
  webSourceMemory.set(url, entry);
  if (webSourceMemory.size > MAX_WEB_SOURCE_CACHE_ENTRIES) webSourceMemory.delete(webSourceMemory.keys().next().value);
}
async function writeWebSourceCache(url, text) {
  if (!text || text.length > MAX_WEB_SOURCE_CACHE_BYTES || new Blob([text]).size > MAX_WEB_SOURCE_CACHE_BYTES) return;
  var epg = /<tv(?:\s|>)/i.test(text.slice(0, 2048));
  var expires = Date.now() + (epg ? 6 * 60 * 60 * 1000 : 15 * 60 * 1000);
  rememberWebSource(url, { text: text, expires: expires });
  try {
    var key = await sourceCacheKey(url);
    if (!key) return;
    var cache = await window.caches.open(WEB_SOURCE_CACHE);
    await cache.delete(key);
    await cache.put(key, new Response(text, { headers: { 'X-TCLV-Expires': String(expires) } }));
    var keys = await cache.keys();
    for (var i = 0; i < keys.length - MAX_WEB_SOURCE_CACHE_ENTRIES; i++) await cache.delete(keys[i]);
  } catch {}
}
const MAX_SOURCE_DOWNLOAD = 64 * 1024 * 1024;
async function sourceBytes(response, maximum = MAX_SOURCE_DOWNLOAD) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(await response.arrayBuffer());
  const chunks = []; let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > maximum) throw new Error('Source exceeds 64 MiB');
      chunks.push(value);
    }
    const result = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
    return result;
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
  finally { reader.releaseLock(); }
}
async function decodeWebSourceResponse(response, maximum = MAX_SOURCE_DOWNLOAD) {
  let bytes = await sourceBytes(response, maximum);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error(t('loadError'));
    bytes = await sourceBytes(new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))), maximum);
  }
  return new globalThis.TextDecoder().decode(bytes);
}
async function fetchWebSource(url, options) {
  if (!isMixedContent(url)) {
    var direct;
    try { direct = await fetch(url, { signal: globalThis.AbortSignal?.timeout?.(45000), cache: options.forceReload ? 'reload' : 'no-cache' }); } catch {}
    if (direct) {
      if (!direct.ok) throw new Error(direct.status + ' ' + direct.statusText);
      return decodeWebSourceResponse(direct);
    }
  }
  if (!state.corsProxy) throw new Error(t('corsNeeded'));
  var target = proxyUrl(url);
  if (usingVercelProxy()) {
    var parsed = new URL(target, location.origin);
    parsed.searchParams.set('resource', 'source');
    if (options.forceReload) parsed.searchParams.set('refresh', '1');
    target = parsed.href;
  }
  var response;
  try { response = await fetch(target, { signal: globalThis.AbortSignal?.timeout?.(45000), cache: options.forceReload ? 'reload' : 'default' }); } catch {}
  if (response?.ok) return decodeWebSourceResponse(response);
  if (!usingVercelProxy() && !canProxyStreams()) {
    try { response = await fetch(state.corsProxy + url, { signal: globalThis.AbortSignal?.timeout?.(45000) }); } catch {}
    if (response?.ok) return decodeWebSourceResponse(response);
  }
  if (response?.status === 413) throw new Error(t('sourceTooLarge'));
  if (response?.status === 403 || response?.status === 415) throw new Error(t('proxyBlocked'));
  throw new Error(t('loadError') + ' (' + (response?.status || 'network') + ')');
}
async function loadTextFromUrl(url, options = {}) {
  url = normalizeDownloadUrl(String(url || '').trim());
  if (getPlatform() === 'android' && window.Capacitor?.Plugins?.CapacitorHttp) {
    // Android's WebView still enforces CORS on fetch()/XHR even though this
    // is a "native" platform — unlike Electron (which strips CORS headers
    // via a session interceptor), nothing here bypasses it. Many EPG/playlist
    // hosts don't send Access-Control-Allow-Origin, so a direct fetch() just
    // fails with an opaque "Failed to fetch". Capacitor's native HTTP bridge
    // performs the request outside the WebView and isn't subject to CORS.
    return await fetchViaCapacitorHttp(url, options);
  }
  if (isNativePlatform()) {
    var response = await fetch(url, { signal: globalThis.AbortSignal?.timeout?.(45000), cache: options.forceReload ? 'reload' : 'no-cache' });
    if (!response.ok) throw new Error(response.status + ' ' + response.statusText);
    return decodeWebSourceResponse(response);
  }
  var pendingKey = url + (options.forceReload ? ':refresh' : '');
  if (pendingWebSources.has(pendingKey)) return pendingWebSources.get(pendingKey);
  var pending = (async function() {
    if (!options.forceReload) {
      var cached = await readWebSourceCache(url);
      if (cached !== null) return cached;
    }
    var text = await fetchWebSource(url, options);
    await writeWebSourceCache(url, text);
    return text;
  })();
  pendingWebSources.set(pendingKey, pending);
  try { return await pending; } finally { pendingWebSources.delete(pendingKey); }
}
async function loadPlaylistText(text, sourceName = '') { try { const channels = playlistChannels(text, sourceName); state.channels = channels; ++epgChannelsGeneration; const saved = safeGet('tclv.lastChannel.' + state.activePlaylistId, safeGet('tclv.lastChannel')); state.selectedChannelId = channels.some(ch => ch.id === saved) ? saved : channels[0]?.id || null; epgProgramCache.clear(); renderAll(); if (state.epgSources.length) await rebuildMergedEpg(); if (globalThis.TCLVAndroidPlayer?.active) globalThis.TCLVAndroidPlayer.refresh(); scheduleLogoIndex(); if (state.selectedChannelId) showSwitchOverlay(selectedChannel()); if (pendingChannelLink) openChannelLink(pendingChannelLink); syncWatchNext(); showMessage(`${t('playlistLoaded')}: ${channels.length}`); } catch (error) { showMessage(`${t('loadError')} ${error.message || ''}`); } }
async function loadEpgText(text) { try { state.epg = parseXmlTv(text); reindexEpg(); renderAll(); showMessage(`${t('epgLoaded')}: ${state.epg.size}`); } catch (error) { showMessage(`${t('loadError')} ${error.message || ''}`); } }
async function readFile(file) {
  const maximum = /\.json$/i.test(file.name) ? 256 * 1024 * 1024 : MAX_SOURCE_DOWNLOAD;
  if (file.size > maximum) throw new Error('File exceeds the supported size');
  return decodeWebSourceResponse(new Response(file), maximum);
}
function xmlTvDate(date) { const pad = (value) => String(value).padStart(2, '0'); const offsetMinutes = -date.getTimezoneOffset(); const sign = offsetMinutes >= 0 ? '+' : '-'; const absolute = Math.abs(offsetMinutes); const offset = `${sign}${pad(Math.floor(absolute / 60))}${pad(absolute % 60)}`; return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())} ${offset}`; }
let persistSourcesPending = Promise.resolve();
function persistSources() {
  const snapshot = { playlists: state.playlists.map(exportableSourceRecord), epgSources: state.epgSources.map(source => ({ ...exportableSourceRecord(source), nativeCache: source.nativeCache })) };
  persistSourcesPending = persistSourcesPending.catch(function() {}).then(() => globalThis.TCLVStorage.saveSnapshot(snapshot));
  persistSourcesPending.catch(() => showMessage(state.language === 'sk' ? 'Úložisko je plné alebo nedostupné. Exportujte dáta do súboru.' : 'Storage unavailable or full. Export your data to a file.', 0));
  return persistSourcesPending;
}
function savePlaylistMeta() { return persistSources(); }
function saveEpgMeta() { return persistSources(); }
function addPlaylistRecord(record) {
  if (record.text) playlistChannels(record.text, record.name);
  state.playlists.unshift(record); state.activePlaylistId = record.id;
  savePlaylistMeta(); safeSet('tclv.activePlaylistId', record.id); renderSourceLists();
}
let playlistGeneration = 0;
let epgChannelsGeneration = 0;
async function activatePlaylist(id, options = {}) {
  const item = state.playlists.find(p => p.id === id);
  if (!item) return;
  const run = ++playlistGeneration;
  const previousActiveId = state.activePlaylistId;
  state.activePlaylistId = id; safeSet('tclv.activePlaylistId', id);
  try {
    if (item.origin !== 'local' && (!item.text || options.forceReload || !item.fetchedAt || Date.now() - item.fetchedAt > 15 * 60 * 1000)) {
      try {
        const text = await loadTextFromUrl(item.source, { forceReload: options.forceReload });
        if (run !== playlistGeneration) return;
        playlistChannels(text, item.name);
        item.text = text; item.fetchedAt = Date.now(); item.type = playlistTypeFromSource(item.source, text); savePlaylistMeta();
      } catch (error) { if (!item.text) throw error; }
    }
    if (run !== playlistGeneration) return;
    if (!item.text) throw new Error(state.language === 'sk' ? 'Vyberte pôvodný lokálny súbor.' : 'Select the original local file.');
    playlistChannels(item.text, item.name);
    await loadPlaylistText(item.text, item.name);
    if (run !== playlistGeneration) return;
    if (state.epgSources.length) await reloadEpgSources();
    await autoLoadEpgFromPlaylist(item.text, run);
  } catch (error) { if (run === playlistGeneration) { state.activePlaylistId = state.playlists.some(p => p.id === previousActiveId) ? previousActiveId : null; safeSet('tclv.activePlaylistId', state.activePlaylistId || ''); showMessage(error.message === t('playlistInvalid') ? error.message : t('loadError')); } }
  if (run === playlistGeneration) renderSourceLists();
}
async function removePlaylist(id) {
  state.playlists = state.playlists.filter(p => p.id !== id);
  if (state.activePlaylistId === id) {
    ++playlistGeneration;
    state.activePlaylistId = state.playlists[0]?.id || null;
    safeSet('tclv.activePlaylistId', state.activePlaylistId || '');
    state.channels = []; state.selectedChannelId = null;
    stopInternalPlayers(); destroySlot1(); setPlayerActive(false); renderAll();
    if (state.activePlaylistId) await activatePlaylist(state.activePlaylistId);
  }
  savePlaylistMeta(); renderSourceLists();
}
function removeEpgSource(id) { state.epgSources = state.epgSources.filter(e => e.id !== id); saveEpgMeta(); rebuildMergedEpg(); }
async function toggleEpgSource(id) {
  const item = state.epgSources.find(e => e.id === id);
  if (!item) return;
  item.active = item.active === false;
  if (item.active) await reloadEpgSources();
  saveEpgMeta(); await rebuildMergedEpg();
}
function addEpgRecord(record) {
  if (record.active === undefined) record.active = true;
  if (record.text) record.fetchedAt = Date.now();
  state.epgSources.unshift(record); saveEpgMeta(); renderSourceLists(); rebuildMergedEpg();
}
function parseEpgListTemplate(text) {
  var entries = [];
  String(text || '').split(/\r?\n/).forEach(function(rawLine) {
    var line = rawLine.trim();
    if (!line || line.startsWith('#')) return;
    var eqIndex = line.indexOf('=');
    var name, url;
    if (eqIndex > -1) {
      name = line.slice(0, eqIndex).trim();
      url = line.slice(eqIndex + 1).trim();
    } else {
      name = '';
      url = line;
    }
    if (!/^https?:\/\//i.test(url)) return;
    entries.push({ name: name || sourceNameFromUrl(url, 'epg.xml'), url: url });
  });
  return entries;
}
async function importEpgListFile(file) {
  var text = await readFile(file);
  var entries = parseEpgListTemplate(text);
  if (!entries.length) { showMessage(t('epgListEmpty')); return; }
  var added = 0;
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];
    if (state.epgSources.some(function(s) { return globalThis.TCLVEpg.sourceKey(s.source) === globalThis.TCLVEpg.sourceKey(entry.url); })) continue;
    addEpgRecord({ id: 'epg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), name: entry.name, source: entry.url, origin: 'network', active: true });
    added++;
  }
  await reloadEpgSources({ showOnLoad: false });
  showMessage(t('epgListImported') + ': ' + added + '/' + entries.length);
}
function yieldToMain() { return new Promise(function(resolve) { setTimeout(resolve, 0); }); }
let epgGeneration = 0;
// Playlist generation of the last completed merge; -1 = never merged.
let epgMergedPlaylist = -1;
let epgWorker;
let epgRequestId = 0;
const epgJobs = new Map();
function parseEpgOffThread(text) {
  if (typeof Worker === 'undefined') return typeof text === 'string' ? Promise.resolve(parseXmlTv(text)) : Promise.reject(new Error('EPG worker unavailable'));
  if (!epgWorker) {
    epgWorker = new Worker('./lib/epg-worker.js');
    epgWorker.onmessage = event => {
      const job = epgJobs.get(event.data.id); if (!job) return;
      epgJobs.delete(event.data.id);
      if (event.data.error) job.reject(new Error(event.data.error));
      // Programme times stay epoch milliseconds: no per-programme copy and no two Date
      // objects each (hundreds of thousands on a large guide). Formatting and arithmetic
      // accept numbers; callers needing a Date wrap it themselves.
      else { const map = new Map(event.data.entries); map.stats = event.data.stats; job.resolve(map); }
    };
    epgWorker.onerror = () => { for (const job of epgJobs.values()) job.reject(new Error('EPG worker failed')); epgJobs.clear(); epgWorker.terminate(); epgWorker = null; };
  }
  const id = ++epgRequestId, wanted = new Map();
  for (const channel of state.channels) {
    const country = globalThis.TCLVEpg.country(channel.tvgId) || String(channel.tvgCountry || '').toLowerCase() || globalThis.TCLVEpg.country(channel.tvgName);
    for (const key of channelEpgKeys(channel)) { if (!wanted.has(key)) wanted.set(key, new Set()); wanted.get(key).add(country); }
  }
  return new Promise((resolve, reject) => { epgJobs.set(id, { resolve, reject }); epgWorker.postMessage({ id, ...(typeof text === 'string' ? { text } : { url: text.url }), wanted: [...wanted.keys()], countries: [...wanted].map(([key, countries]) => [key, [...countries]]), pastDays: Math.max(2, ...state.channels.map(ch => Math.min(30, ch.catchupDays || 0))) }); });
}
function epgSourceVersion(source) { return source.nativeCache ? source.nativeCache + ':' + source.fetchedAt : source.text; }
async function epgSourceInput(source) {
  if (!source.nativeCache) return source.text;
  const { path } = await window.Capacitor.Plugins.TCLVPlayer.getEpgCache({ key: source.nativeCache });
  return { url: window.Capacitor.convertFileSrc(path) };
}
async function* nativeEpgText(key) {
  const { path } = await window.Capacitor.Plugins.TCLVPlayer.getEpgCache({ key });
  const response = await fetch(window.Capacitor.convertFileSrc(path));
  if (!response.ok) throw new Error('Cached EPG unavailable');
  const reader = response.body.getReader(), decoder = new globalThis.TextDecoder();
  try {
    while (true) { const { done, value } = await reader.read(); if (done) break; yield decoder.decode(value, { stream: true }); }
    const rest = decoder.decode(); if (rest) yield rest;
  } finally { await reader.cancel().catch(() => {}); }
}
function epgSourceStatus(source, parsed) {
  const stats = parsed.stats;
  if (!stats) return;
  source.stats = stats;
  source.status = !stats.programmes ? 'empty' : stats.last < Date.now() ? 'outdated' : stats.first > Date.now() ? 'future' : !parsed.size ? 'unmatched' : !stats.current ? 'noCurrent' : 'ready';
  delete source.error;
}
function epgFailure(error) {
  const message = String(error?.message || '');
  const http = message.match(/\bHTTP (\d{3})\b|^(\d{3})\b/);
  if (http) return 'HTTP ' + (http[1] || http[2]);
  if (message === t('sourceTooLarge')) return '3 MiB (proxy)';
  if (/XMLTV|XML|parser/i.test(message)) return 'XML';
  if (/64 MiB|too large|size limit/i.test(message)) return '64 MiB';
  if (/timed out|timeout|abort/i.test(message)) return 'timeout';
  if (/TLS|certificate|SSL/i.test(message)) return 'TLS';
  if (/cache/i.test(message)) return 'cache';
  return 'network';
}
async function rebuildMergedEpg() {
  const run = ++epgGeneration;
  const playlist = epgChannelsGeneration;
  const active = state.epgSources.filter(source => source.active !== false && (source.text || source.nativeCache));
  const maps = [];
  for (const source of active) {
    if (run !== epgGeneration || playlist !== epgChannelsGeneration) return;
    try {
      const text = epgSourceVersion(source);
      if (!source.parsed || source.parsedText !== text || source.parsedPlaylist !== playlist) {
        if (!source.parsePending || source.pendingText !== text || source.pendingPlaylist !== playlist) {
          source.pendingText = text; source.pendingPlaylist = playlist;
          source.parsePending = epgSourceInput(source).then(parseEpgOffThread);
        }
        const pending = source.parsePending;
        const parsed = await pending;
        if (source.parsePending === pending) source.parsePending = null;
        if (run !== epgGeneration || playlist !== epgChannelsGeneration || epgSourceVersion(source) !== text) return;
        source.parsed = parsed; source.parsedText = text; source.parsedPlaylist = playlist;
        if (source.status !== 'error') epgSourceStatus(source, parsed);
      }
      source.parsed.sourceUrl = source.source; maps.push(source.parsed);
    } catch (error) { source.parsePending = null; source.status = 'error'; source.error = epgFailure(error); }
    await yieldToMain();
  }
  if (run !== epgGeneration || playlist !== epgChannelsGeneration) return;
  // No translateUi(): a merge changes data, not labels.
  state.epg = mergeEpgMaps(maps); reindexEpg(); renderSourceLists(); renderChannels(); if (state.epgVisible) renderGuide(); refreshNativeMetadata();
  epgMergedPlaylist = playlist;
}
async function autoLoadEpgFromPlaylist(text, generation = playlistGeneration) {
  var urls = extractM3UEpgUrls(text);
  if (!urls.length) return;
  var countries = new Set();
  for (var c = 0; c < state.channels.length; c++) {
    var m = state.channels[c].tvgId?.match(/\.([a-z]{2})$/i);
    if (m) countries.add(m[1].toUpperCase());
  }
  const assigned = new Set(state.channels.map(channel => channel.tvgUrl).filter(Boolean));
  var prioritized = urls;
  if (countries.size) {
    var matched = urls.filter(function(url) {
      var fn = (url.split('/').pop() || '').toUpperCase();
      return [...countries].some(function(c) { return fn.includes('_' + c) || fn.includes(c + '.'); });
    });
    if (matched.length) prioritized = matched.concat(urls.filter(function(u) { return matched.indexOf(u) === -1; }));
  }
  prioritized = [...prioritized.filter(url => assigned.has(url)), ...prioritized.filter(url => !assigned.has(url))];
  var loaded = 0;
  var maxAttempts = Math.min(prioritized.length, 12);
  for (var i = 0; i < maxAttempts; i++) {
    if (generation !== playlistGeneration) return;
    var url = prioritized[i];
    if (loaded >= 3 && !assigned.has(url)) continue;
    if (state.epgSources.some(function(s) { return globalThis.TCLVEpg.sourceKey(s.source) === globalThis.TCLVEpg.sourceKey(url); })) continue;
    const record = { id: 'epg-' + Date.now() + '-' + Math.random().toString(36).slice(2,6), name: sourceNameFromUrl(url, 'epg.xml'), source: url, origin: 'network', active: true };
    addEpgRecord(record);
    await reloadEpgSources({ onlyId: record.id, showOnLoad: false });
    if (generation !== playlistGeneration) return;
    if (record.parsed?.size) loaded++;
  }
  if (loaded > 0) showMessage(t('epgAutoDetected'));
}
function lockScreen() {
  state.locked = true; globalThis.TCLVAndroidPlayer?.scheduleBounds();
  state.lockTapCount = 0;
  state.lockHoldStarted = false;
  state.lockHoldTriggered = false;
  clearTimeout(state.lockTapTimer);
  clearTimeout(state.lockHoldTimer);
  clearTimeout(state.lockButtonHoldTimer);
  if (dom.lockOverlay) { dom.lockOverlay.hidden = false; dom.lockOverlay.classList.remove('show-unlock'); }
  if (dom.lockButton) dom.lockButton.classList.add('active');
  showMessage(t('locked'));
}
function unlockScreen() {
  state.locked = false; globalThis.TCLVAndroidPlayer?.scheduleBounds();
  state.lockTapCount = 0;
  state.lockHoldStarted = false;
  state.lockHoldTriggered = false;
  clearTimeout(state.lockTapTimer);
  clearTimeout(state.lockHoldTimer);
  clearTimeout(state.lockButtonHoldTimer);
  if (dom.lockOverlay) { dom.lockOverlay.hidden = true; dom.lockOverlay.classList.remove('show-unlock'); }
  if (dom.lockButton) dom.lockButton.classList.remove('active');
  showMessage(t('unlocked'));
}
function revealLockUnlock() {
  if (!state.locked) return;
  dom.lockOverlay?.classList.add('show-unlock');
  clearTimeout(state.lockTapTimer);
  state.lockTapTimer = setTimeout(function() {
    state.lockTapCount = 0;
    dom.lockOverlay?.classList.remove('show-unlock');
  }, 2200);
}
function startLockHold() {
  if (!state.locked) return;
  revealLockUnlock();
  state.lockHoldStarted = true;
  state.lockHoldTriggered = false;
  clearTimeout(state.lockHoldTimer);
  state.lockHoldTimer = setTimeout(function() {
    state.lockHoldTriggered = true;
    unlockScreen();
  }, 2000);
}
function cancelLockHold() {
  clearTimeout(state.lockHoldTimer);
  state.lockHoldStarted = false;
}
function startTopLockHold() {
  clearTimeout(state.lockButtonHoldTimer);
  state.lockHoldTriggered = false;
  state.lockButtonHoldTimer = setTimeout(function() {
    state.lockHoldTriggered = true;
    if (!state.locked) lockScreen();
  }, 2000);
}
function cancelTopLockHold() {
  clearTimeout(state.lockButtonHoldTimer);
  if (!state.lockHoldTriggered && !state.locked) showMessage(t('holdLockHint'), 1800);
}
function isTextEntryTarget(target) {
  var tag = target?.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable;
}
function isSelectKey(event) {
  return event.key === 'Enter' || event.key === ' ' || event.key === 'Select'
    || ((!event.key || event.key === 'Unidentified') && (event.keyCode === 23 || event.keyCode === 66));
}
function isBackKey(event) {
  return event.key === 'Escape' || event.key === 'Backspace' || event.key === 'BrowserBack' || event.key === 'GoBack' || event.key === 'Back' || event.keyCode === 4 || event.keyCode === 461;
}
function isGuideKey(event) {
  return event.key === 'Guide' || event.key === 'TVGuide' || event.key === 'ProgramGuide' || event.keyCode === 172;
}
function isChannelUpKey(event) {
  return event.key === 'PageUp' || event.key === 'ChannelUp' || event.keyCode === 166;
}
function isChannelDownKey(event) {
  return event.key === 'PageDown' || event.key === 'ChannelDown' || event.keyCode === 167;
}
function focusSelectedChannel() {
  if (state.sidebarMode === 'hidden') { dom.chToggle.focus(); return; }
  const ordered = filteredChannels();
  const index = ordered.findIndex(ch => ch.id === state.selectedChannelId);
  if (ordered.length > 150) { focusChannelIndex(index < 0 ? 0 : index); return; }
  const active = dom.channelGrid.querySelector('.channel-card.active') || dom.channelGrid.querySelector('.channel-card') || dom.channelGrid.querySelector('.empty-action');
  active?.focus();
  active?.scrollIntoView({ block: 'nearest' });
}
function focusGuideItem() {
  if (!state.epgVisible) return;
  focusRemoteControl(dom.epgGuide.querySelector('.program.current') || dom.epgGuide.querySelector('.program') || dom.epgSearch);
}
// Channel numbers come from tvg-chno, or the playlist position when absent.
function channelNumberOf(channel) { return channel.number || state.channels.indexOf(channel) + 1; }
function channelByNumber(number) {
  return state.channels.find(ch => ch.number === number) || (state.channels.some(ch => ch.number) ? null : state.channels[number - 1]) || null;
}
let digitBuffer = '', digitTimer = 0;
function enterChannelDigit(digit) {
  clearTimeout(digitTimer);
  digitBuffer = (digitBuffer + digit).slice(-5);
  const preview = channelByNumber(Number(digitBuffer));
  showMessage(digitBuffer + (preview ? ' · ' + preview.name : ''), 1800);
  digitTimer = setTimeout(commitChannelDigits, 1500);
}
function commitChannelDigits() {
  clearTimeout(digitTimer);
  const number = Number(digitBuffer); digitBuffer = '';
  const channel = number ? channelByNumber(number) : null;
  if (channel) { selectChannel(channel.id); focusSelectedChannel(); }
  else if (number) showMessage(t('channelNotFound') + ' ' + number, 2000);
}
function selectPreviousChannel() {
  const previous = state.channels.find(ch => ch.id === state.previousChannelId);
  if (previous) { selectChannel(previous.id); focusSelectedChannel(); }
}
function selectRelativeChannel(delta) {
  const channels = filteredChannels();
  if (!channels.length) return;
  const idx = channels.findIndex((ch) => ch.id === state.selectedChannelId);
  const base = idx >= 0 ? idx : 0;
  const next = (base + delta + channels.length) % channels.length;
  selectChannel(channels[next].id);
  focusSelectedChannel();
}
function handleBackStep() {
  if (state.locked) {
    revealLockUnlock();
    return true;
  }
  if (dom.catchupModal && !dom.catchupModal.hidden) { closeCatchupModal(); return true; }
  if (dom.programDetailModal && !dom.programDetailModal.hidden) {
    closeProgramDetail();
    return true;
  }
  if (!dom.settingsPanel.hidden) {
    closeSettings();
    return true;
  }
  if (isStageFullscreen()) { exitStageFullscreen(); return true; }
  if (dom.switchOverlay.classList.contains('show')) {
    hideSwitchOverlay();
    return true;
  }
  if (state.epgVisible) {
    setEpgVisible(false);
    focusSelectedChannel();
    return true;
  }
  if (state.sidebarMode === 'hidden') {
    setSidebarMode('rail', true);
    focusSelectedChannel();
    return true;
  }
  if (state.sidebarMode === 'rail') {
    setSidebarMode('full', true);
    focusSelectedChannel();
    return true;
  }
  return false;
}
function toggleAutostart() {
  state.autostart = !state.autostart;
  safeSet('tclv.autostart', String(state.autostart));
  if (dom.autostartCheck) dom.autostartCheck.checked = state.autostart;
  if (dom.autostartToggle) { dom.autostartToggle.classList.toggle('active', state.autostart); dom.autostartToggle.setAttribute('aria-checked', String(state.autostart)); }
  showMessage(state.autostart ? t('autostartOn') : t('autostartOff'));
  if (window.Capacitor?.Plugins?.TCLVPlayer) {
    window.Capacitor.Plugins.TCLVPlayer.setAutostart({ enabled: state.autostart })
      .then(function(result) { if (result?.needsOverlayPermission) showMessage(t('autostartOverlay')); })
      .catch(function() {});
  }
}
function syncBackgroundPlaybackNative() {
  if (window.Capacitor?.Plugins?.TCLVPlayer) {
    window.Capacitor.Plugins.TCLVPlayer.setBackgroundPlayback({ enabled: state.backgroundPlayback }).catch(function() {});
  }
}
function toggleBackgroundPlayback() {
  state.backgroundPlayback = !state.backgroundPlayback;
  safeSet('tclv.backgroundPlayback', String(state.backgroundPlayback));
  if (dom.backgroundPlaybackCheck) dom.backgroundPlaybackCheck.checked = state.backgroundPlayback;
  if (dom.backgroundPlaybackToggle) { dom.backgroundPlaybackToggle.classList.toggle('active', state.backgroundPlayback); dom.backgroundPlaybackToggle.setAttribute('aria-checked', String(state.backgroundPlayback)); }
  syncBackgroundPlaybackNative();
  showMessage(state.backgroundPlayback ? t('backgroundPlaybackOn') : t('backgroundPlaybackOff'));
}
function topbarFocusables() {
  return [dom.lockButton, dom.tvFullscreen, dom.chToggle, dom.epgToggle, dom.menuToggle].filter(function(el) {
    return el && !el.hidden && el.offsetParent !== null;
  });
}
function focusTopbar(fromEnd) {
  var list = topbarFocusables();
  var target = fromEnd ? list[list.length - 1] : list[0];
  target?.focus();
}
let settingsReturnFocus;
function openSettings(focusTarget) {
  // The settings drawer is outside the player stage and would be invisible in full screen.
  if (isStageFullscreen()) exitStageFullscreen();
  if (dom.settingsPanel.hidden) settingsReturnFocus = document.activeElement;
  dom.settingsPanel.hidden = false; dom.settingsOverlay.hidden = false; dom.menuToggle?.setAttribute('aria-expanded', 'true');
  document.querySelector('.topbar')?.setAttribute('inert', '');
  document.querySelector('.workspace')?.setAttribute('inert', '');
  const header = dom.settingsPanel.querySelector('.settings-header');
  dom.settingsPanel.style.scrollPaddingTop = `${header.offsetHeight + 40}px`;
  if (focusTarget?.matches('.native-select-hidden')) focusTarget = focusTarget.nextElementSibling?.querySelector('button');
  if (!focusRemoteControl(focusTarget)) focusRemoteControl(dom.settingsClose);
}
function closeSettings() {
  closeCustomSelects();
  dom.settingsPanel.hidden = true; dom.settingsOverlay.hidden = true; dom.menuToggle?.setAttribute('aria-expanded', 'false');
  document.querySelector('.topbar')?.removeAttribute('inert');
  document.querySelector('.workspace')?.removeAttribute('inert');
  if (!focusRemoteControl(settingsReturnFocus)) focusRemoteControl(dom.menuToggle);
  settingsReturnFocus = null;
}
function canFocusRemoteControl(node) {
  return node?.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length > 0
    && !node.closest('[hidden], [inert]') && window.getComputedStyle(node).visibility === 'visible';
}
function visibleFocusables(root) {
  return [...root.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')].filter(canFocusRemoteControl);
}
function focusRemoteControl(node) {
  if (!canFocusRemoteControl(node)) return false;
  if (node.closest('.settings-header')) dom.settingsPanel.scrollTop = 0;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}
// The settings header is sticky: on screen it sits right above whatever is scrolled
// into view, so measure it where it belongs, above the first section.
function modalControlRect(control) {
  const rect = control.getBoundingClientRect();
  if (!control.closest('.settings-header')) return rect;
  const scrolled = dom.settingsPanel.scrollTop * (dom.settingsPanel.currentCSSZoom || 1);
  return { left: rect.left, right: rect.right, top: rect.top - scrolled, bottom: rect.bottom - scrolled };
}
function directionalModalControl(target, controls, key) {
  const source = modalControlRect(target);
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  const direction = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
  const [start, end, acrossStart, acrossEnd] = vertical ? ['top', 'bottom', 'left', 'right'] : ['left', 'right', 'top', 'bottom'];
  let nearest, best = Infinity;
  for (const control of controls) {
    if (control === target) continue;
    const rect = modalControlRect(control);
    const distance = direction * (rect[start] + rect[end] - source[start] - source[end]) / 2;
    const gap = Math.max(0, rect[acrossStart] - source[acrossEnd], source[acrossStart] - rect[acrossEnd]);
    const overlap = Math.min(rect[end], source[end]) - Math.max(rect[start], source[start]);
    const sameRow = vertical && overlap > Math.min(rect[end] - rect[start], source[end] - source[start]) / 2;
    if (distance <= 1 || sameRow || (!vertical && gap > 0)) continue;
    const cross = Math.abs(rect[acrossStart] + rect[acrossEnd] - source[acrossStart] - source[acrossEnd]);
    const score = distance + Math.min(gap, 80) / 4 + cross / 200;
    if (score < best) { nearest = control; best = score; }
  }
  return nearest;
}
// Buttons over the picture a remote can reach: error actions first, then the info panel.
function stageActionFocusables() {
  return [dom.playerMessage, dom.switchOverlay].flatMap(root => visibleFocusables(root));
}
function openRemoteModal() {
  return [dom.programDetailModal, dom.catchupModal, dom.settingsPanel].find(modal => modal && !modal.hidden) || null;
}
// A blurred or re-rendered control leaves focus on <body>. Continue from the last
// control instead of restarting at the first one in the panel or the top bar.
let lastRemoteFocus = null;
function restoreRemoteFocus() {
  if (getPlatform() !== 'android' || (document.activeElement && document.activeElement !== document.body)) return;
  const modal = openRemoteModal();
  if (!modal || modal.contains(lastRemoteFocus)) focusRemoteControl(lastRemoteFocus);
}
// Full screen on a TV: up/down switch channels, OK or left/right bring up the channel
// panel, and OK again opens the programme. Buttons over the picture stay reachable.
function handleTvFullscreenKey(event, target, consume) {
  const key = event.key;
  if (key === 'ArrowUp' || key === 'ArrowDown') { consume(); if (!event.repeat) selectRelativeChannel(key === 'ArrowUp' ? -1 : 1); return true; }
  const select = isSelectKey(event) && !digitBuffer;
  if (!select && key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
  const buttons = stageActionFocusables(), index = buttons.indexOf(target);
  consume();
  if (event.repeat) return true;
  if (select) {
    if (index >= 0) target.click();
    else if (dom.switchOverlay.classList.contains('show')) openCurrentProgramDetail();
    else { const channel = selectedChannel(); if (channel) showSwitchOverlay(channel); }
  } else if (buttons.length) buttons[index < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, index + (key === 'ArrowLeft' ? -1 : 1)))].focus();
  else { const channel = selectedChannel(); if (channel) showSwitchOverlay(channel); }
  return true;
}
function handleRemoteKey(event) {
  const key = event.key;
  const arrow = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key);
  if (arrow && !state.locked) restoreRemoteFocus();
  const target = document.activeElement || event.target;
  if (event.isComposing || target.closest?.('.pin-dialog')) return;
  const consume = () => { event.preventDefault(); event.stopImmediatePropagation(); };
  const move = (list, delta, wrap = false) => {
    const index = list.indexOf(target); let next = index < 0 ? 0 : index + delta;
    if (wrap && list.length) next = (next + list.length) % list.length;
    list[Math.max(0, Math.min(list.length - 1, next))]?.focus();
  };
  if (state.locked) { consume(); if (isBackKey(event)) revealLockUnlock(); if (isSelectKey(event)) unlockScreen(); return; }
  const modal = openRemoteModal();
  const custom = modal?.querySelector('.custom-select.open');
  if (isBackKey(event)) {
    if (key === 'Backspace' && isTextField(target)) return;
    if (custom) { consume(); if (!event.repeat) closeCustomSelect(custom, true); return; }
    if ((event.repeat && modal) || handleBackStep()) consume(); return;
  }
  if (isTextField(target) && target.readOnly && isSelectKey(event) && !custom) { consume(); if (!event.repeat) startTextEditing(target); return; }
  if (target === editingField) {
    // The keyboard takes the remote's arrows while it is open. One that arrives here means it was closed.
    if (arrow && (!event.isTrusted || key === 'ArrowUp' || key === 'ArrowDown')) stopTextEditing();
    else if (key === 'Enter' && !event.repeat) setTimeout(stopTextEditing, 0);
  }
  if (modal) {
    if (isChannelUpKey(event) || isChannelDownKey(event) || isGuideKey(event) ||
      ['Info', 'MediaInfo', 'ContextMenu', 'LastChannel', 'MediaPlayPause'].includes(key)) { consume(); return; }
    const scope = custom ? custom.querySelector('.custom-select-menu') : modal;
    if (arrow || key === 'Tab' || (custom && ['Home', 'End'].includes(key))) {
      if (!custom && isTextField(target) && !target.readOnly && event.isTrusted && ['ArrowLeft', 'ArrowRight'].includes(key)) return;
      consume();
      const controls = visibleFocusables(scope), index = controls.indexOf(target);
      const step = (key === 'Tab' && event.shiftKey) || key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      if (key === 'Tab') {
        focusRemoteControl(controls[index < 0 ? (step < 0 ? controls.length - 1 : 0) : (index + step + controls.length) % controls.length]);
      } else if (custom) {
        focusRemoteControl(controls[key === 'Home' ? 0 : key === 'End' ? controls.length - 1 : index < 0 ? 0 : index + step]);
      } else {
        const next = index < 0 ? controls[0] : directionalModalControl(target, controls, key);
        if (!focusRemoteControl(next) && modal === dom.programDetailModal && ['ArrowUp', 'ArrowDown'].includes(key)) {
          modal.querySelector('.program-detail-body')?.scrollBy(0, 64 * step);
        }
      }
      return;
    }
    if (isSelectKey(event)) {
      if (!scope.contains(target)) { consume(); focusRemoteControl(visibleFocusables(scope)[0]); }
      else if (!isTextField(target) && target.tagName !== 'SELECT') { consume(); if (!event.repeat) target.click(); }
    }
    return;
  }
  if (isTextEntryTarget(target) && !target.readOnly) return;
  if (isAppFullscreen() && isTv() && handleTvFullscreenKey(event, target, consume)) return;
  if ((key === 'f' || key === 'F') && !event.ctrlKey && !event.altKey && !event.metaKey) { consume(); toggleStageFullscreen(); return; }
  if (!event.ctrlKey && !event.altKey && !event.metaKey) {
    if (key === 'm' || key === 'M') { consume(); if (!event.repeat) changeVolume(0); return; }
    if (key === '+' || key === '-') { consume(); changeVolume(key === '+' ? 0.05 : -0.05); return; }
    if (isStageFullscreen() && getPlatform() !== 'android' && (key === 'ArrowUp' || key === 'ArrowDown')) { consume(); changeVolume(key === 'ArrowUp' ? 0.05 : -0.05); return; }
  }
  if (/^[0-9]$/.test(key) && !event.ctrlKey && !event.altKey && !event.metaKey) { consume(); if (!event.repeat) enterChannelDigit(key); return; }
  if (key === 'LastChannel' || (key === 'Enter' && digitBuffer)) { consume(); if (digitBuffer) commitChannelDigits(); else selectPreviousChannel(); return; }
  if (key === 'MediaPlayPause' || key === 'MediaPlay' || key === 'MediaPause') { consume(); if (globalThis.TCLVAndroidPlayer?.active) globalThis.TCLVAndroidPlayer.control(key === 'MediaPlayPause' ? 'toggle' : key === 'MediaPlay' ? 'play' : 'pause'); else if (dom.video.paused) dom.video.play().catch(() => {}); else dom.video.pause(); return; }
  if (isGuideKey(event)) { consume(); if (isAppFullscreen()) { setAppFullscreen(false); if (state.epgVisible) { focusGuideItem(); return; } } setEpgVisible(!state.epgVisible); if (state.epgVisible) focusGuideItem(); else focusSelectedChannel(); return; }
  if (['Info', 'MediaInfo', 'ContextMenu'].includes(key)) { consume(); openCurrentProgramDetail(); return; }
  if (isChannelUpKey(event) || isChannelDownKey(event)) { consume(); selectRelativeChannel(isChannelUpKey(event) ? -1 : 1); return; }
  const card = target.closest?.('.channel-card');
  if (card) {
    const ordered = filteredChannels();
    const index = ordered.findIndex(ch => ch.id === card.dataset.channelId);
    if (key === 'ArrowUp' && index === 0) { consume(); focusTopbar(); return; }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) { consume(); focusChannelIndex(key === 'Home' ? 0 : key === 'End' ? ordered.length - 1 : index + (key === 'ArrowDown' ? 1 : -1)); return; }
    // Right walks card → favourite star → buttons over the picture → top bar.
    if (key === 'ArrowRight') {
      consume();
      const star = target === card && !dom.playerMessage.querySelector('.message-actions') ? card.querySelector('.fav-action') : null;
      star?.focus();
      if (!star || document.activeElement !== star) { const action = stageActionFocusables()[0]; if (action) action.focus(); else focusTopbar(); }
      return;
    }
    if (key === 'ArrowLeft' && target !== card) { consume(); card.focus(); return; }
    if (isSelectKey(event)) { consume(); if (!event.repeat) { if (target === card) selectChannel(card.dataset.channelId); else target.click(); } return; }
  }
  if (target.closest?.('.top-actions')) {
    if (key === 'ArrowUp') { consume(); return; }
    if (key === 'ArrowDown') { consume(); if (target === dom.epgToggle && state.epgVisible) focusGuideItem(); else focusSelectedChannel(); return; }
    if (key === 'ArrowLeft' || key === 'ArrowRight') { consume(); const list = topbarFocusables(); if (key === 'ArrowLeft' && target === list[0]) focusSelectedChannel(); else move(list, key === 'ArrowLeft' ? -1 : 1); return; }
  }
  if (arrow && target.closest?.('.player-message, .switch-overlay')) {
    consume();
    const list = stageActionFocusables(), index = list.indexOf(target);
    if (key === 'ArrowUp' || (key === 'ArrowRight' && index === list.length - 1)) focusTopbar();
    else if (key === 'ArrowDown' || (key === 'ArrowLeft' && index <= 0)) focusSelectedChannel();
    else move(list, key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (arrow && isStageFullscreen() && stageActionFocusables().length) { consume(); stageActionFocusables()[0].focus(); return; }
  if (arrow && target.closest?.('.guide-panel')) {
    consume();
    const row = target.closest('.timeline-row');
    if (row && ['ArrowUp', 'ArrowDown'].includes(key)) {
      const index = guideWindow.channels.findIndex(ch => ch.id === row.dataset.channelId);
      const next = index + (key === 'ArrowUp' ? -1 : 1);
      if (next < 0) { dom.epgBack.focus(); return; }
      const channel = guideWindow.channels[next]; if (!channel) return;
      if (guideWindow.channels.length > 150) { guideWindow.start = Math.max(0, next - 12); dom.epgGuide.scrollTop = Math.max(0, next * guideWindow.rowHeight - dom.epgGuide.clientHeight / 2); renderGuide(); }
      const nextRow = [...dom.epgGuide.querySelectorAll('.timeline-row')].find(node => node.dataset.channelId === channel.id);
      nextRow?.querySelector('.program')?.focus(); return;
    }
    if (target.closest('.section-title')) {
      if (key === 'ArrowUp') { focusTopbar(); return; }
      if (key === 'ArrowLeft' && target === dom.epgBack) { focusSelectedChannel(); return; }
    }
    move(visibleFocusables(dom.guidePanel), ['ArrowUp', 'ArrowLeft'].includes(key) ? -1 : 1); return;
  }
  if (arrow) { consume(); if (key === 'ArrowLeft' || key === 'ArrowDown') focusSelectedChannel(); else focusTopbar(); return; }
  if (isSelectKey(event) && target.tagName !== 'VIDEO') { consume(); if (!event.repeat) target.click(); }
}
function bindEvents() {
  dom.epgToggle?.addEventListener('click', toggleEpg);
  dom.sidebarToggle?.addEventListener('click', toggleSidebar);
  dom.chToggle?.addEventListener('click', toggleSidebar);
  dom.qualitySelect?.addEventListener('change', function() { if (globalThis.TCLVAndroidPlayer?.active) { state.nativeQuality = parseInt(this.value, 10); globalThis.TCLVAndroidPlayer.quality(state.nativeQuality); return; } if (!state.hls) return; var v = parseInt(this.value, 10); state.hls.currentLevel = isNaN(v) ? -1 : v; });
  dom.epgBack?.addEventListener('click', function() { state.epgOffsetHours -= EPG_STEP_HOURS; renderGuide(); });
  dom.epgFwd?.addEventListener('click', function() { state.epgOffsetHours += EPG_STEP_HOURS; renderGuide(); });
  dom.epgZoomIn?.addEventListener('click', function() { if (state.epgZoom > 0.5) { state.epgZoom = Math.max(0.5, state.epgZoom / EPG_ZOOM_FACTOR); renderGuide(); } });
  dom.epgZoomOut?.addEventListener('click', function() { if (state.epgZoom < 4) { state.epgZoom = Math.min(4, state.epgZoom * EPG_ZOOM_FACTOR); renderGuide(); } });
  dom.menuToggle?.addEventListener('click', ()=> dom.settingsPanel.hidden ? openSettings() : closeSettings());
  dom.settingsClose?.addEventListener('click', closeSettings); dom.settingsOverlay?.addEventListener('click', closeSettings);
  dom.playlistFile.addEventListener('change', async () => { const file = dom.playlistFile.files?.[0]; if (!file) return; try { const text = await readFile(file); const record = { id: `pl-${Date.now()}`, name: file.name, source: file.name, type: playlistTypeFromSource(file.name, text), origin: 'local', text }; addPlaylistRecord(record); await activatePlaylist(record.id); } catch (error) { showMessage(`${t('loadError')} ${error.message}`); } finally { dom.playlistFile.value = ''; } });
  dom.epgFile.addEventListener('change', async () => { const file = dom.epgFile.files?.[0]; if (!file) return; dom.epgFile.value = ''; /* the same file can be picked again */ try { const text = await readFile(file); addEpgRecord({ id: `epg-${Date.now()}`, name: file.name, source: file.name, origin: 'local', text }); } catch (error) { showMessage(`${t('loadError')} ${error.message}`); } });
  dom.epgListFile?.addEventListener('change', async () => { const file = dom.epgListFile.files?.[0]; if (!file) return; dom.epgListFile.value = ''; /* the same file can be picked again */ try { await importEpgListFile(file); } catch (error) { showMessage(`${t('loadError')} ${error.message}`); } dom.epgListFile.value = ''; });
  dom.exportEpgList?.addEventListener('click', exportEpgListFile);
  dom.reloadEpg?.addEventListener('click', forceRefreshEpg);
  dom.addPlaylistUrl?.addEventListener('click', async () => { try { const url = dom.playlistUrl.value.trim(); if (!url) return; const text = await loadTextFromUrl(url); const name = sourceNameFromUrl(url, 'playlist'); const record = { id: `pl-${Date.now()}`, name, source: url, type: playlistTypeFromSource(url, text), origin: 'network', text }; addPlaylistRecord(record); dom.playlistUrl.value = ''; await activatePlaylist(record.id); } catch (error) { showMessage(`${t('loadError')} ${error.message}`); } });
  dom.addEpgUrl?.addEventListener('click', async () => { try { const url = dom.epgUrl.value.trim(); if (!url) return; if (!/^https?:$/i.test(new URL(url).protocol)) throw new Error('HTTP(S) required'); const record = { id: `epg-${Date.now()}`, name: sourceNameFromUrl(url, 'epg.xml'), source: url, origin: 'network' }; addEpgRecord(record); dom.epgUrl.value = ''; await reloadEpgSources({ onlyId: record.id, showOnLoad: false }); } catch (error) { showMessage(`${t('loadError')} ${epgFailure(error)}`); } });
  dom.corsProxyInput?.addEventListener('change', async () => {
    state.corsProxy = dom.corsProxyInput.value.trim(); safeSet('tclv.corsProxy', state.corsProxy);
    if (!state.corsProxy) return;
    var needsReload = !state.epg.size || state.epgSources.some(function(s) { return s.origin === 'network' && !s.text; });
    if (needsReload && state.activePlaylistId) {
      showMessage(t('proxyChanged'));
      var pl = state.playlists.find(function(p) { return p.id === state.activePlaylistId; });
      if (pl) await autoLoadEpgFromPlaylist(pl.text);
    }
    var channel = selectedChannel();
    if (channel) playChannel(channel);
  });
  dom.epgSearch?.addEventListener('input', () => { guideWindow.start = 0; dom.epgGuide.scrollTop = 0; renderGuide(); });
  let guideScrollFrame;
  dom.epgGuide.addEventListener('scroll', () => { if (guideWindow.channels.length <= 150) return; cancelAnimationFrame(guideScrollFrame); guideScrollFrame = requestAnimationFrame(() => { const start = Math.max(0, Math.floor(dom.epgGuide.scrollTop / guideWindow.rowHeight) - 12); if (Math.abs(start - guideWindow.start) > 8) { guideWindow.start = start; renderGuide(); } }); }, { passive: true });
  let channelScrollFrame;
  dom.channelGrid.addEventListener('scroll', () => { if (state.channels.length <= 150) return; cancelAnimationFrame(channelScrollFrame); channelScrollFrame = requestAnimationFrame(() => { const start = channelWindowStart(Math.floor(dom.channelGrid.scrollTop / channelWindow.rowHeight)); if (Math.abs(start - channelWindow.start) > 8) { channelWindow.start = start; renderChannels(); } }); }, { passive: true });
  dom.pipButton?.addEventListener('click', togglePip);
  document.addEventListener('enterpictureinpicture', function() { dom.pipButton?.classList.add('active'); });
  document.addEventListener('leavepictureinpicture', function() { dom.pipButton?.classList.remove('active'); });
  dom.mvToggle?.addEventListener('click', toggleMultiview);
  dom.mvSlot0?.addEventListener('click', function() { if (state.multiview && state.mvSlot !== 0) setMvFocus(0); });
  dom.mvSlot1?.addEventListener('click', function() { if (state.multiview && state.mvSlot !== 1) setMvFocus(1); });
  dom.lockButton?.addEventListener('pointerdown', function(e) { e.preventDefault(); startTopLockHold(); }, { passive: false });
  dom.lockButton?.addEventListener('pointerup', function(e) { e.preventDefault(); cancelTopLockHold(); }, { passive: false });
  dom.lockButton?.addEventListener('pointercancel', cancelTopLockHold);
  dom.lockButton?.addEventListener('pointerleave', cancelTopLockHold);
  dom.lockButton?.addEventListener('click', function(e) { e.preventDefault(); });
  dom.lockUnlock?.addEventListener('pointerdown', function(e) {
    e.stopPropagation();
    e.preventDefault();
    startLockHold();
  }, { passive: false });
  dom.lockUnlock?.addEventListener('pointerup', function(e) {
    e.stopPropagation();
    e.preventDefault();
    cancelLockHold();
  }, { passive: false });
  dom.lockUnlock?.addEventListener('pointercancel', function(e) {
    e.stopPropagation();
    e.preventDefault();
    cancelLockHold();
  }, { passive: false });
  dom.lockUnlock?.addEventListener('click', function(e) { e.stopPropagation(); e.preventDefault(); });
  if (dom.lockOverlay) {
    dom.lockOverlay.addEventListener('pointerdown', function(e) {
      e.stopPropagation();
      e.preventDefault();
      if (e.target === dom.lockOverlay) revealLockUnlock();
    }, { passive: false });
    dom.lockOverlay.addEventListener('pointerup', function(e) {
      e.stopPropagation();
      e.preventDefault();
    }, { passive: false });
    dom.lockOverlay.addEventListener('pointercancel', function(e) {
      e.stopPropagation();
      e.preventDefault();
      cancelLockHold();
    }, { passive: false });
    dom.lockOverlay.addEventListener('pointerleave', cancelLockHold);
    dom.lockOverlay.addEventListener('dblclick', function(e) {
      e.stopPropagation();
      e.preventDefault();
    }, { passive: false });
    dom.lockOverlay.addEventListener('click', function(e) {
      e.stopPropagation();
      e.preventDefault();
    }, { passive: false });
    dom.lockOverlay.addEventListener('contextmenu', function(e) {
      e.stopPropagation();
      e.preventDefault();
    }, { passive: false });
    if (!window.PointerEvent) {
      dom.lockOverlay.addEventListener('touchstart', function(e) {
        e.stopPropagation();
        e.preventDefault();
        if (e.target === dom.lockOverlay) revealLockUnlock();
      }, { passive: false });
      dom.lockOverlay.addEventListener('touchend', function(e) {
        e.stopPropagation();
        e.preventDefault();
      }, { passive: false });
      dom.lockOverlay.addEventListener('touchcancel', function(e) {
        e.stopPropagation();
        e.preventDefault();
        cancelLockHold();
      }, { passive: false });
    }
  }
  dom.autostartToggle?.addEventListener('click', function(e) { e.preventDefault(); toggleAutostart(); });
  initStageFullscreen(); initVolumeControls();
  dom.sleepTimerSelect?.addEventListener('change', () => { setSleepTimer(Number(dom.sleepTimerSelect.value)); showMessage(Number(dom.sleepTimerSelect.value) ? t('sleepSet') + ' ' + dom.sleepTimerSelect.value + ' min' : t('sleepOff')); });
  dom.textSizeSelect?.addEventListener('change', () => applyTextSize(dom.textSizeSelect.value));
  if (dom.updateCheck) {
    dom.updateCheck.closest('label').hidden = !(window.TCLVNative?.openReleasePage || window.Capacitor?.Plugins?.TCLVPlayer?.openReleasePage);
    dom.updateCheck.checked = safeGet('tclv.updateCheck', 'true') === 'true';
    dom.updateCheck.addEventListener('change', () => { safeSet('tclv.updateCheck', String(dom.updateCheck.checked)); if (dom.updateCheck.checked) void checkForUpdate({ force: true }); });
  }
  setTimeout(() => { void checkForUpdate(); }, 15000);
  if (dom.favoritesFirst) {
    dom.favoritesFirst.checked = state.favoritesFirst;
    dom.favoritesFirst.addEventListener('change', () => {
      state.favoritesFirst = dom.favoritesFirst.checked; safeSet('tclv.favoritesFirst', String(state.favoritesFirst));
      channelWindow.start = 0; renderChannels(); if (state.epgVisible) renderGuide();
    });
  }
  dom.parentalSave?.addEventListener('click', () => { void saveParentalLock(); });
  // Version, commit and build date, stamped by scripts/copy-web.mjs, so a screenshot identifies the build.
  const buildInfo = document.getElementById('buildInfo');
  if (buildInfo) buildInfo.textContent = 'TCLVPlayer ' + (document.querySelector('meta[name="tclv-build"]')?.content || 'dev');
  // Windows: keep the player above other windows (mini-player use).
  if (dom.onTopToggle && window.TCLVNative?.setAlwaysOnTop) {
    const showOnTop = on => { dom.onTopToggle.classList.toggle('active', on); dom.onTopToggle.setAttribute('aria-pressed', String(on)); };
    dom.onTopToggle.hidden = false;
    window.TCLVNative.getAlwaysOnTop?.().then(showOnTop).catch(() => {});
    dom.onTopToggle.addEventListener('click', () => { window.TCLVNative.setAlwaysOnTop(dom.onTopToggle.getAttribute('aria-pressed') !== 'true').then(showOnTop).catch(() => {}); });
  }
  if (dom.textSizeSelect) { dom.textSizeSelect.value = safeGet('tclv.textSize', '1'); applyTextSize(dom.textSizeSelect.value); }
  if (dom.parentalWords) dom.parentalWords.value = parentalConfig()?.words.join(', ') || '';
  dom.backgroundPlaybackToggle?.addEventListener('click', function(e) { e.preventDefault(); toggleBackgroundPlayback(); });
  dom.exportSettings?.addEventListener('click', exportSettings);
  dom.tvFullscreen?.addEventListener('click', toggleStageFullscreen);
  document.addEventListener('focusin', syncAndroidTextFocus);
  document.addEventListener('focusout', event => { if (event.target === editingField) stopTextEditing(); });
  document.addEventListener('click', event => { if (isTextField(event.target) && event.target.readOnly) startTextEditing(event.target); });
  window.addEventListener('resize', trackTvKeyboard);
  document.addEventListener('focusin', event => { lastRemoteFocus = event.target; });
  document.addEventListener('focusout', function() { setTimeout(syncAndroidTextFocus, 0); });
  dom.importFile?.addEventListener('change', function() { var file = dom.importFile.files?.[0]; if (file) { importSettingsFromFile(file); dom.importFile.value = ''; } });
  document.addEventListener('keydown', handleRemoteKey, true);
  // Another tab of the web version changed the lock.
  window.addEventListener('storage', event => { if (event.key === 'tclv.parental' || event.key === null) { parentalCache = undefined; parentalUnlocked = false; } });
  dom.playerSelect.addEventListener('change', () => { state.player = dom.playerSelect.value; if (getPlatform() === 'android') { dom.mvToggle.hidden = state.player === 'native'; if (state.player === 'native' && state.multiview) toggleMultiview(); } syncCustomSelects(); saveCurrentPlayer(); const channel = selectedChannel(); if (channel) playChannel(channel); });
  dom.languageSelect.addEventListener('change', () => { state.language = dom.languageSelect.value; safeSet('tclv.language', state.language); renderAll(); });
}
let epgReloadPending;
async function forceRefreshEpg() {
  if (dom.reloadEpg.disabled) return;
  const report = (key, duration) => { dom.epgRefreshStatus.textContent = t(key); showMessage(t(key), duration); };
  if (!state.epgSources.some(source => source.active !== false)) { report('epgNoSources'); return; }
  const focused = document.activeElement === dom.reloadEpg;
  dom.reloadEpg.disabled = true; dom.reloadEpg.setAttribute('aria-busy', 'true');
  report('epgRefreshing', 0);
  try {
    // A forced request must run after an existing automatic refresh, not join it.
    if (epgReloadPending) await epgReloadPending;
    for (const source of state.epgSources) if (source.active !== false && source.origin === 'local') source.parsed = null;
    const result = await reloadEpgSources({ forceReload: true, showOnLoad: false });
    await persistSources();
    report(result.failures ? 'epgRefreshPartial' : result.unavailable ? 'epgRefreshNeedsAttention' : 'epgRefreshDone');
  } catch { report('loadError'); }
  finally {
    dom.reloadEpg.disabled = false; dom.reloadEpg.removeAttribute('aria-busy');
    if (focused && !dom.settingsPanel.hidden && document.activeElement === document.body) dom.reloadEpg.focus({ preventScroll: true });
  }
}
async function reloadEpgSources(options = {}) {
  if (epgReloadPending) { if (options.onlyId) { await epgReloadPending; return reloadEpgSources(options); } return epgReloadPending; }
  epgReloadPending = (async function() {
    const native = getPlatform() === 'android' && window.Capacitor?.Plugins?.TCLVPlayer?.fetchEpgSource;
    const plugin = window.Capacitor?.Plugins?.TCLVPlayer;
    const sources = state.epgSources.filter(s => s.active !== false && s.origin !== 'local' && s.source &&
      (!options.onlyId || s.id === options.onlyId) &&
      (options.forceReload || ((!s.retryAt || Date.now() >= s.retryAt) && ((!s.text && !s.nativeCache) || s.error === 'cache' || !s.fetchedAt || Date.now() - s.fetchedAt >= 6 * 60 * 60 * 1000))));
    let failures = 0;
    // Two simultaneous sources bound peak RAM on small TV devices.
    const parallel = native ? 1 : 2;
    for (let i = 0; i < sources.length; i += parallel) {
      await Promise.all(sources.slice(i, i + parallel).map(async source => {
        let download;
        source.status = 'loading'; delete source.error; renderSourceLists();
        try {
          let text;
          const addresses = globalThis.TCLVEpg.downloadUrls(normalizeDownloadUrl(source.source));
          for (let attempt = 0; attempt < addresses.length; attempt++) {
            try {
              if (native) { download = await plugin.fetchEpgSource({ url: addresses[attempt] }); text = { url: window.Capacitor.convertFileSrc(download.path) }; }
              else text = await loadTextFromUrl(addresses[attempt], { forceReload: !!options.forceReload || !!source.text });
              break;
            } catch (error) { if (attempt === addresses.length - 1) throw error; }
          }
          const parsedPlaylist = epgChannelsGeneration;
          // Unchanged guide (HTTP 304 or identical text): keep the parsed result.
          const unchanged = source.parsed && source.parsedPlaylist === parsedPlaylist &&
            (download ? download.notModified && source.nativeCache === download.key : typeof text === 'string' && text === source.text);
          if (unchanged) {
            if (download) await plugin.commitEpgSource({ id: download.id });
            source.fetchedAt = Date.now(); source.parsedText = epgSourceVersion(source);
            source.failures = 0; delete source.retryAt; epgSourceStatus(source, source.parsed);
            return;
          }
          const parsed = await parseEpgOffThread(text);
          if (!state.epgSources.includes(source)) { if (download) await plugin.discardEpgSource({ id: download.id }); return; }
          if (download) { await plugin.commitEpgSource({ id: download.id }); source.nativeCache = download.key; delete source.text; }
          else { source.text = text; delete source.nativeCache; }
          source.fetchedAt = Date.now(); source.parsed = parsed;
          source.parsedText = epgSourceVersion(source); source.parsedPlaylist = parsedPlaylist;
          source.failures = 0; delete source.retryAt; epgSourceStatus(source, parsed);
        } catch (error) {
          if (download) await plugin.discardEpgSource({ id: download.id }).catch(() => {});
          failures++; source.status = 'error'; source.error = epgFailure(error);
          source.failures = (source.failures || 0) + 1; source.retryAt = Date.now() + Math.min(3600000, 60000 * 2 ** Math.min(source.failures - 1, 6));
        }
      }));
    }
    // The periodic check usually downloads nothing; re-merging and re-rendering
    // a large guide every minute would only burn CPU on TV devices.
    if (sources.length || epgMergedPlaylist !== epgChannelsGeneration) await rebuildMergedEpg();
    if (sources.length) await persistSources();
    if (failures && failures === sources.length && options.showOnLoad !== false) showMessage(t('loadError') + ' (EPG)');
    if (state.epg.size && !state.epgVisible && options.showOnLoad === true) toggleEpg();
    const unavailable = state.epgSources.filter(source => source.active !== false && ['empty', 'outdated', 'future', 'unmatched', 'noCurrent'].includes(source.status)).length;
    return { failures, unavailable };
  })();
  try { return await epgReloadPending; } finally { epgReloadPending = null; }
}
function searchChannel(query) {
  // Spoken names arrive with spaces ("ct 24" for ČT24), so compare without them.
  const wanted = normalizeChannelName(query).replace(/ /g, '');
  if (!wanted) return selectedChannel();
  if (/^\d+$/.test(wanted)) return channelByNumber(Number(wanted));
  const scored = state.channels.map(channel => {
    const name = normalizeChannelName(channel.name).replace(/ /g, '');
    const score = name === wanted ? 3 : name.startsWith(wanted) ? 2 : name.includes(wanted) || (wanted.includes(name) && name.length > 2) ? 1 : 0;
    return { channel, score };
  }).filter(item => item.score).sort((a, b) => b.score - a.score || a.channel.name.length - b.channel.name.length);
  return scored[0]?.channel || null;
}
// ─── Update notice (Windows/Android builds; the web is always current) ──────
// Once a day the app asks GitHub for the latest release and offers its download
// page. Nothing is installed automatically: the installers are not signed.
const RELEASES_URL = 'https://github.com/bucala/TCLVPlayer/releases/';
function installedVersion() { return (document.querySelector('meta[name="tclv-build"]')?.content || '').split(' ')[0]; }
async function checkForUpdate({ force = false } = {}) {
  const opener = window.TCLVNative?.openReleasePage || window.Capacitor?.Plugins?.TCLVPlayer?.openReleasePage;
  const current = installedVersion();
  if (!opener || !/^\d+\.\d+\.\d+$/.test(current) || safeGet('tclv.updateCheck', 'true') !== 'true') return;
  if (!force && Date.now() - Number(safeGet('tclv.updateCheckedAt', '0')) < 86400000) return;
  safeSet('tclv.updateCheckedAt', String(Date.now()));
  let release;
  try {
    const response = await fetch('https://api.github.com/repos/bucala/TCLVPlayer/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', referrerPolicy: 'no-referrer', signal: globalThis.AbortSignal?.timeout?.(15000) });
    if (!response.ok) return;
    release = await response.json();
  } catch { return; }
  const latest = String(release?.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(latest) || compareVersions(latest, current) <= 0 || safeGet('tclv.updateDismissed', '') === latest) return;
  const page = String(release.html_url || '').startsWith(RELEASES_URL) ? release.html_url : RELEASES_URL + 'latest';
  showMessage(t('updateAvailable') + ' ' + latest, 0);
  const actions = document.createElement('div'); actions.className = 'message-actions';
  const open = document.createElement('button'); open.type = 'button'; open.textContent = t('updateDownload');
  open.addEventListener('click', () => { hideMessage(); Promise.resolve(window.TCLVNative?.openReleasePage ? window.TCLVNative.openReleasePage(page) : window.Capacitor.Plugins.TCLVPlayer.openReleasePage({ url: page })).catch(() => {}); });
  const later = document.createElement('button'); later.type = 'button'; later.textContent = t('updateLater');
  later.addEventListener('click', () => { safeSet('tclv.updateDismissed', latest); hideMessage(); });
  actions.append(open, later); dom.playerMessage.append(actions);
}
// Favourite channels in the Google TV Watch Next row (Android TV only; ignored elsewhere).
let watchNextTimer = 0;
function syncWatchNext() {
  if (getPlatform() !== 'android' || !window.Capacitor?.Plugins?.TCLVPlayer?.syncWatchNext) return;
  clearTimeout(watchNextTimer);
  watchNextTimer = setTimeout(() => {
    const channels = state.channels.filter(channel => state.favorites.has(channel.id)).slice(0, 10).map(channel => ({
      id: channel.id, name: channel.name, logo: normalizeLogoUrl(sanitizeLogoUrl(state.logoResolved[channelLogoCacheKey(channel)] || channel.logo)) || '' }));
    window.Capacitor.Plugins.TCLVPlayer.syncWatchNext({ channels }).catch(() => {});
  }, 2000);
}
// tclvplayer://channel/<id or number> (Android intent, launcher shortcut, Assistant link).
let pendingChannelLink = '';
function openChannelLink(value) {
  const key = decodeURIComponent(String(value || '')).trim();
  if (!key) return;
  if (!state.channels.length) { pendingChannelLink = key; return; }
  pendingChannelLink = '';
  if (key.startsWith('search:')) {
    // Voice search: the closest channel name; an empty query resumes the current channel.
    const found = searchChannel(key.slice(7));
    if (found) { selectChannel(found.id); focusSelectedChannel(); } else showMessage(t('channelNotFound') + ' ' + key.slice(7), 3000);
    return;
  }
  const channel = state.channels.find(ch => ch.id === key) || (/^\d+$/.test(key) ? channelByNumber(Number(key)) : null) ||
    state.channels.find(ch => ch.name.toLowerCase() === key.toLowerCase());
  if (channel) { selectChannel(channel.id); focusSelectedChannel(); } else showMessage(t('channelNotFound') + ' ' + key, 3000);
}
async function init() {
  if (getPlatform() === 'android') {
    void window.Capacitor?.Plugins?.TCLVPlayer?.addListener?.('openChannel', event => openChannelLink(event?.channel))?.catch?.(() => {});
    await globalThis.TCLVAndroidPlayer.install({ slot: dom.mvSlot0, settings: dom.settingsPanel, detail: dom.programDetailModal, archive: dom.catchupModal,
      underlay: isTv, locked: () => state.locked, nativeChosen: () => state.player === 'native', onUnlock: () => unlockScreen(),
      onState: event => {
        const channel = state.channels.find(ch => ch.id === event.id);
        if (channel && state.selectedChannelId !== channel.id) { state.selectedChannelId = channel.id; updateChannelSelectionUi(); showSwitchOverlay(channel); refreshNativeMetadata(); }
        syncAndroidPlaybackActive(!!event.playWhenReady || !!event.buffering);
        if (event.qualities) { const changed = JSON.stringify(state.nativeQualities) !== JSON.stringify(event.qualities); state.nativeQualities = event.qualities; if (changed) buildQualityMenu(); }
        if (event.error) showMessage(t('streamUnavailable'));
        else if (event.playing) { hideMessage(); if (channel) setStreamStatus(channel.id, 'ok'); }
      }
    });
  }
  const savedSources = await globalThis.TCLVStorage.loadSnapshot();
  if (savedSources) { state.playlists = savedSources.playlists; state.epgSources = savedSources.epgSources; }
  else if (state.playlists.length || state.epgSources.length) {
    try { await persistSources(); localStorage.removeItem('tclv.playlists'); localStorage.removeItem('tclv.epgSources'); } catch { /* Keep legacy data until migration succeeds. */ }
  }
  if (!state.playlists.some(p => p.id === state.activePlaylistId)) state.activePlaylistId = state.playlists[0]?.id || null;
  bindEvents();
  state.player = dom.playerSelect.value = state.player;
  if (getPlatform() === 'android') { dom.mvToggle.hidden = state.player === 'native'; }
  state.language = translations[state.language] ? state.language : 'sk';
  state.corsProxy = detectCorsProxySync();
  if (dom.corsProxyInput) dom.corsProxyInput.value = state.corsProxy;
  var platform = getPlatform();
  document.documentElement.dataset.platform = platform;
  // Android without a touch screen is a TV: larger text for viewing from the sofa.
  if (platform === 'android' && !navigator.maxTouchPoints) document.documentElement.dataset.tv = '';
  if (platform === 'android') {
    try { if (window.screen?.orientation?.lock) window.screen.orientation.lock('any').catch(function() {}); } catch {}
  }
  if (platform === 'electron' || platform === 'android') {
    var netSection = dom.corsProxyInput?.closest('.settings-section');
    if (netSection) netSection.style.display = 'none';
  } else if (platform === 'web-http') {
    var corsHintEl = dom.corsProxyInput?.closest('.settings-section')?.querySelector('.settings-hint');
    if (corsHintEl) { corsHintEl.dataset.i18n = 'webHttpHint'; corsHintEl.textContent = t('webHttpHint'); }
  }
  if (!isNativePlatform()) {
    dom.playerSelect.querySelectorAll('.native-only').forEach(function(opt) { opt.disabled = true; opt.hidden = true; });
  }
  initCustomSelects();
  if (dom.pipButton && (document.pictureInPictureEnabled || platform === 'android')) dom.pipButton.removeAttribute('hidden');
  // A TV has no touch screen to lock; the same place opens full screen.
  if (platform === 'android') (isTv() ? dom.tvFullscreen : dom.lockButton)?.removeAttribute('hidden');
  armTvTextFields();
  if (dom.autostartCheck) dom.autostartCheck.checked = state.autostart;
  if (dom.autostartToggle) { dom.autostartToggle.classList.toggle('active', state.autostart); dom.autostartToggle.setAttribute('aria-checked', String(state.autostart)); }
  if (dom.backgroundPlaybackCheck) dom.backgroundPlaybackCheck.checked = state.backgroundPlayback;
  if (dom.backgroundPlaybackToggle) { dom.backgroundPlaybackToggle.classList.toggle('active', state.backgroundPlayback); dom.backgroundPlaybackToggle.setAttribute('aria-checked', String(state.backgroundPlayback)); }
  if (platform === 'android') syncBackgroundPlaybackNative();
  setPlayerActive(false); renderSourceLists();
  await detectLocalProxy();
  if (state.playlists.length && state.activePlaylistId) {
    activatePlaylist(state.activePlaylistId).then(function() {
      if (!state.channels.length && state.playlists.length) {
        setTimeout(function() {
          activatePlaylist(state.activePlaylistId, { forceReload: true }).then(function() {
            if (platform === 'android') ensureEpgLoadedForActivePlaylist();
          });
        }, 3000);
      }
      if (platform === 'android') ensureEpgLoadedForActivePlaylist();
    });
  } else if (state.playlists.length && !state.activePlaylistId) {
    state.activePlaylistId = state.playlists[0].id;
    safeSet('tclv.activePlaylistId', state.activePlaylistId);
    activatePlaylist(state.activePlaylistId).then(function() {
      if (platform === 'android') ensureEpgLoadedForActivePlaylist();
    });
  } else {
    renderAll();
    if (state.epgSources.length) reloadEpgSources(platform === 'android' ? { showOnLoad: false } : {});
  }
  setSidebarMode(state.sidebarMode);
  setInterval(function() { if (!document.hidden) refreshChannelProgress(); void reloadEpgSources({ showOnLoad: false }); }, 60 * 1000);
}
// Browser/Electron Media Session: channel and programme in the Windows media
// overlay, Chrome's media hub and phone lock screens, with prev/next channel.
// Android's native player has its own Media3 session.
let mediaSessionBound = false;
function updateMediaSession() {
  const session = navigator.mediaSession;
  if (!session || typeof window.MediaMetadata !== 'function' || globalThis.TCLVAndroidPlayer?.active) return;
  const channel = selectedChannel();
  if (!channel) { session.metadata = null; return; }
  const programme = currentProgram(channel);
  const logo = normalizeLogoUrl(sanitizeLogoUrl(state.logoResolved[channelLogoCacheKey(channel)] || channel.logo));
  try {
    session.metadata = new window.MediaMetadata({ title: programme?.title || channel.name, artist: channel.name, album: 'TCLVPlayer', artwork: logo && /^https?:/i.test(logo) ? [{ src: logo }] : [] });
  } catch { /* an unsupported artwork URL must not break playback */ }
  if (mediaSessionBound) return;
  mediaSessionBound = true;
  const handlers = {
    previoustrack: () => selectRelativeChannel(-1), nexttrack: () => selectRelativeChannel(1),
    play: () => dom.video.play()?.catch?.(() => {}), pause: () => dom.video.pause(),
  };
  for (const [action, handler] of Object.entries(handlers)) { try { session.setActionHandler(action, handler); } catch { /* action not supported here */ } }
}
function refreshChannelProgress() {
  epgProgramCache.clear();
  refreshNativeMetadata();
  updateMediaSession();
  if (state.epgVisible && dom.programDetailModal.hidden && dom.settingsPanel.hidden) updateGuideTime();
  var byId = new Map();
  for (var i = 0; i < state.channels.length; i++) byId.set(state.channels[i].id, state.channels[i]);
  dom.channelGrid.querySelectorAll('.channel-card').forEach(function(card) {
    var ch = byId.get(card.dataset.channelId);
    if (!ch) return;
    var prog = currentProgram(ch);
    var bar = card.querySelector('.progress-track span');
    if (bar) bar.style.width = progress(prog) + '%';
    var txt = card.querySelector('.channel-text p');
    if (txt) txt.textContent = prog?.title || t('noProgram');
  });
}
init();
