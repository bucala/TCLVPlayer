"use strict";
// Pure playback helpers without DOM or app state, shared by app.js and tests.
(function(root) {
// Media3 needs an explicit HLS MIME type only for playlists it cannot recognise by
// extension. Forcing it on extensionless Xtream URLs (http://host/user/pass/1234),
// which are usually raw MPEG-TS, made them fail; unknown URLs are left to Media3's
// content sniffing instead.
function nativeStreamType(url) {
  var raw = String(url || '');
  var type = getStreamType(raw);
  if (type !== 'hls') return type;
  var parsed; try { parsed = new URL(raw); } catch { return 'unknown'; }
  if (/\.m3u8$/i.test(parsed.pathname) || /(?:^|[?&])(?:output|type|format|ext)=(?:m3u8|hls)(?:&|$)/i.test(parsed.search)) return 'hls';
  return 'unknown';
}
function getStreamType(url) {
  var raw = String(url || '');
  if (/^rtmps?:\/\//i.test(raw)) return 'rtmp';
  if (/^rtsps?:/i.test(raw)) return 'rtsp';
  var clean = raw.split('?')[0].toLowerCase();
  if (clean.endsWith('.m3u8')) return 'hls';
  if (clean.endsWith('.flv')) return 'flv';
  if (clean.endsWith('.ts')) return 'ts';
  if (clean.endsWith('.mp4') || clean.endsWith('.mpv')) return 'mp4';
  if (clean.endsWith('.webm')) return 'webm';
  return 'hls';
}
function guessMimeType(url) { var t = getStreamType(url); if (t === 'hls') return 'application/x-mpegURL'; if (t === 'mp4') return 'video/mp4'; if (t === 'webm') return 'video/webm'; if (t === 'flv') return 'video/x-flv'; return 'application/x-mpegURL'; }
// M3U catch-up modes (Kodi/TiviMate conventions): "default" uses catchup-source as a
// full URL, "append" adds it to the channel URL, "shift"/"timeshift" add utc/lutc.
// Without a source, Xtream /live/ URLs map to the provider's /timeshift/ endpoint.
function buildCatchupUrl(channel, start, duration, now = Date.now()) {
  var pad = function(n) { return String(n).padStart(2, '0'); };
  var startStr = start.getFullYear() + '-' + pad(start.getMonth() + 1) + '-' + pad(start.getDate()) + ':' + pad(start.getHours()) + '-' + pad(start.getMinutes());
  var utc = Math.floor(start.getTime() / 1000);
  var utcEnd = utc + duration * 60;
  var lutc = Math.floor(now / 1000);
  var mode = String(channel.catchup || '').trim().toLowerCase();
  var join = function(base, suffix) { return base.includes('?') && suffix.startsWith('?') ? base + '&' + suffix.slice(1) : base + suffix; };
  var template = channel.catchupSource || '';
  if (mode === 'append' && template) template = join(channel.url, template);
  else if ((mode === 'shift' || mode === 'timeshift') && !template) template = join(channel.url, '?utc={utc}&lutc={lutc}');
  var url;
  if (template) {
    url = template
      .replace(/\$?\{utc\}/gi, utc).replace(/\$\{start\}/gi, utc).replace(/\{utcend\}|\$\{end\}/gi, utcEnd)
      .replace(/\{lutc\}|\$\{now\}|\$\{timestamp\}/gi, lutc).replace(/\$?\{offset\}/gi, Math.max(0, lutc - utc))
      .replace(/\{start\}/gi, startStr).replace(/\{duration\}/gi, duration)
      .replace(/\{Y\}/g, start.getFullYear()).replace(/\{m\}/g, pad(start.getMonth() + 1)).replace(/\{d\}/g, pad(start.getDate()))
      .replace(/\{H\}/g, pad(start.getHours())).replace(/\{M\}/g, pad(start.getMinutes())).replace(/\{S\}/g, pad(start.getSeconds()))
      .replace(/\{stream\}/gi, channel.url.split('/').pop() || '');
  } else {
    var m = channel.url.match(/^(https?:\/\/[^/]+)\/(live|movie|series|radio)\/([^/]+)\/([^/]+)\/(.+)$/);
    if (!m) return null;
    url = m[1] + '/timeshift/' + m[3] + '/' + m[4] + '/' + duration + '/' + startStr + '/' + m[5];
  }
  // A playlist decides this URL; only stream protocols may come out of it.
  return /^(?:https?|rtsps?|rtmps?):\/\//i.test(url) ? url : null;
}
function compareVersions(a, b) {
  const left = String(a).replace(/^v/, '').split('.').map(Number), right = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { const diff = (left[i] || 0) - (right[i] || 0); if (diff) return Math.sign(diff); }
  return 0;
}
function normalizeChannelName(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(hd|fhd|uhd|4k|sd|tv)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

const playback = { nativeStreamType, getStreamType, guessMimeType, buildCatchupUrl, compareVersions, normalizeChannelName };
if (typeof module !== "undefined") module.exports = playback;
else root.TCLVPlayback = playback;
})(globalThis);
