import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../native/electron/main.js', import.meta.url), 'utf8');
function desktop({ env = { TCLV_VLC_PATH: 'C:/Players/vlc.exe' }, fs = require('node:fs'), lock = true } = {}) {
  const handlers = new Map();
  const web = Object.assign(new EventEmitter(), { id: 1, mainFrame: { url: '' }, setWindowOpenHandler: vi.fn() });
  const window = Object.assign(new EventEmitter(), { webContents: web, loadFile: vi.fn(file => { web.mainFrame.url = pathToFileURL(file).href; }), isDestroyed: () => false });
  const child = new EventEmitter(); child.kill = vi.fn();
  const spawn = vi.fn().mockImplementation(() => child);
  const session = { setPermissionRequestHandler: vi.fn(), setPermissionCheckHandler: vi.fn(), webRequest: { onBeforeSendHeaders: vi.fn(), onHeadersReceived: vi.fn() } };
  const electron = { app: { commandLine: { appendSwitch: vi.fn() }, requestSingleInstanceLock: () => lock, whenReady: () => ({ then: fn => fn() }), on: vi.fn(), quit: vi.fn() },
    BrowserWindow: function() { return window; }, session: { defaultSession: session }, Menu: { setApplicationMenu: vi.fn() }, ipcMain: { handle: (name, handler) => handlers.set(name, handler) }, dialog: {} };
  vm.runInNewContext(source, { __dirname: fileURLToPath(new URL('../native/electron/', import.meta.url)), process: { platform: 'win32', env }, URL, require: name => name === 'electron' ? electron : name === 'node:child_process' ? { spawn } : name === 'node:fs' ? fs : require(name) });
  const event = { sender: web, senderFrame: web.mainFrame };
  return { handlers, event, web, window, child, spawn, session, electron };
}
describe('desktop boundary and external playback', () => {
  it('rejects external process requests from a subframe or another renderer', async () => {
    const { handlers, event, spawn } = desktop(); const open = handlers.get('open-external-player');
    await expect(open({ ...event, senderFrame: {} }, { player: 'vlc', url: 'https://media.example/live' })).rejects.toThrow('Untrusted');
    await expect(open({ ...event, sender: { id: 2 } }, { player: 'vlc', url: 'https://media.example/live' })).rejects.toThrow('Untrusted');
    event.senderFrame.url = 'https://other.example';
    await expect(open(event, { player: 'vlc', url: 'https://media.example/live' })).rejects.toThrow('Untrusted');
    expect(spawn).not.toHaveBeenCalled();
  });
  it('confirms spawn and honours configured executable path with separate URL arguments', async () => {
    const { handlers, event, child, spawn } = desktop();
    const result = handlers.get('open-external-player')(event, { player: 'vlc', url: 'https://media.example/live?token=fixture' });
    child.emit('spawn'); await expect(result).resolves.toEqual({ started: true });
    expect(spawn.mock.calls[0][0]).toBe('C:/Players/vlc.exe');
    expect(spawn.mock.calls[0][1]).toEqual(['--', 'https://media.example/live?token=fixture']);
    expect(spawn.mock.calls[0][2]).toEqual({ windowsHide: false, stdio: 'ignore' });
  });
  it('finds VLC in Program Files when it is not on PATH', async () => {
    const fs = { statSync: vi.fn(file => { if (file === 'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe') return { isFile: () => true }; throw new Error('ENOENT'); }) };
    const { handlers, event, child, spawn } = desktop({ env: { ProgramFiles: 'C:\\Program Files' }, fs });
    const result = handlers.get('open-external-player')(event, { player: 'vlc', url: 'https://media.example/live' });
    child.emit('spawn'); await result;
    expect(spawn.mock.calls[0][0]).toBe('C:\\Program Files\\VideoLAN\\VLC\\vlc.exe');
  });
  it('a second instance quits without opening a window', () => {
    const { electron, handlers } = desktop({ lock: false });
    expect(electron.app.quit).toHaveBeenCalled();
    expect(electron.Menu.setApplicationMenu).not.toHaveBeenCalled();
    expect(handlers.size).toBeGreaterThan(0);
  });
  it('returns a launch error instead of falsely reporting playback success', async () => {
    const { handlers, event, child } = desktop();
    const result = handlers.get('open-external-player')(event, { player: 'vlc', url: 'https://media.example/live' });
    child.emit('error', new Error('ENOENT')); await expect(result).rejects.toThrow('VLC/mpv');
  });
  it('denies popups and remote navigation', () => {
    const { web } = desktop();
    expect(web.setWindowOpenHandler.mock.calls[0][0]()).toEqual({ action: 'deny' });
    const event = { preventDefault: vi.fn() }; web.emit('will-navigate', event, 'https://other.example'); expect(event.preventDefault).toHaveBeenCalled();
  });
  it('does not throw "Object has been destroyed" when a network request arrives after the window closes', () => {
    const { window, session } = desktop();
    window.emit('closed');
    const onBeforeSendHeaders = session.webRequest.onBeforeSendHeaders.mock.calls[0][1];
    const onHeadersReceived = session.webRequest.onHeadersReceived.mock.calls[0][1];
    expect(() => onBeforeSendHeaders({ webContentsId: 1, requestHeaders: {} }, vi.fn())).not.toThrow();
    expect(() => onHeadersReceived({ webContentsId: 1, responseHeaders: {}, resourceType: 'xhr' }, vi.fn())).not.toThrow();
  });
});
