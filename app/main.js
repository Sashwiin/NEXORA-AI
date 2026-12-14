// Electron main process: owns the window, the pipeline, and the out/ folder.
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { runLookup } = require('../src/lookup');

const ROOT = path.join(__dirname, '..');
// Dev: <project>/out. Packaged exe: %APPDATA%/Gadget Price Checker/out (the exe itself is read-only).
const outDir = () => (app.isPackaged ? path.join(app.getPath('userData'), 'out') : path.join(ROOT, 'out'));
const SAMPLE = path.join(ROOT, 'fixtures', 'prices.sample.json');
const ALLOWED_HOSTS = /(^|\.)(flipkart\.com|amazon\.in|croma\.com|reliancedigital\.in|tinyfish\.ai)$/i;

let win;
let running = false;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 600,
    title: 'Gadget Price Checker',
    backgroundColor: '#030509',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // UI: Sanjitha's NEXORA build (nexora-ai/dist) when present; GPC_UI=classic forces the plain table in app/.
  const nexora = path.join(ROOT, 'nexora-ai', 'dist', 'index.html');
  const useNexora = process.env.GPC_UI !== 'classic' && fs.existsSync(nexora);
  win.loadFile(useNexora ? nexora : path.join(__dirname, 'index.html'));

  // Dev check: GPC_SCREENSHOT=out.png [GPC_WIDTH=390] [GPC_SCROLL=#search] electron .  -> saves a PNG and quits.
  if (!app.isPackaged && process.env.GPC_SCREENSHOT) {
    if (process.env.GPC_WIDTH) win.setContentSize(Number(process.env.GPC_WIDTH), 860);
    win.webContents.on('console-message', (e) => console.log(`[page ${e.level}] ${e.message}`));
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      if (process.env.GPC_SCROLL) {
        await win.webContents.executeJavaScript(`(() => { const e = document.querySelector(${JSON.stringify(process.env.GPC_SCROLL)}); if (e) { document.documentElement.style.scrollBehavior = 'auto'; e.scrollIntoView(); window.scrollBy(0, Number(${JSON.stringify(process.env.GPC_SCROLL_OFFSET || '0')})); } })()`);
        await new Promise((r) => setTimeout(r, 600));
      }
      // GPC_EVAL: JS to run in the page before the capture (e.g. click a button); GPC_WAIT_MS: then wait.
      if (process.env.GPC_EVAL) {
        const out = await win.webContents.executeJavaScript(process.env.GPC_EVAL);
        console.log('GPC_EVAL ->', JSON.stringify(out));
        await new Promise((r) => setTimeout(r, Number(process.env.GPC_WAIT_MS || 1000)));
      }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.GPC_SCREENSHOT, img.toPNG());
      app.quit();
    }, 1500));
  }
}

// Latest real run if one exists, else the labelled sample.
ipcMain.handle('prices:latest', () => {
  const file = path.join(outDir(), 'prices.json');
  const live = readJson(file);
  if (live) {
    const stat = fs.statSync(file);
    return { data: live, origin: 'cached', saved_at: stat.mtime.toISOString() };
  }
  return { data: readJson(SAMPLE), origin: 'sample', saved_at: null };
});

ipcMain.handle('prices:sample', () => ({ data: readJson(SAMPLE), origin: 'sample', saved_at: null }));

// opts: "replay" (old form) or { paid, product, card, pincode }. resolveInput() in lookup.js re-validates.
ipcMain.handle('prices:run', async (_e, opts) => {
  const o = typeof opts === 'string' ? { paid: opts } : (opts && typeof opts === 'object' ? opts : {});
  const paid = ['live', 'replay', 'off'].includes(o.paid) ? o.paid : 'off';
  const input = { product: String(o.product || ''), card: String(o.card || ''), pincode: String(o.pincode || '') };
  if (running) return { error: 'A lookup is already running.' };
  running = true;
  const log = (line) => { if (win && !win.isDestroyed()) win.webContents.send('lookup:log', String(line)); };
  try {
    const data = await runLookup({ outDir: outDir(), log, configFile: path.join(ROOT, 'sites.json'), paid, input });
    return { data, origin: 'live', saved_at: new Date().toISOString() };
  } catch (e) {
    log(`ERROR: ${e.message || e}`);
    return { error: String(e.message || e) };
  } finally {
    running = false;
  }
});

ipcMain.handle('open-external', (_e, url) => {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && ALLOWED_HOSTS.test(u.hostname)) return shell.openExternal(u.toString());
  } catch { /* ignore */ }
  return null;
});

ipcMain.handle('open-out-dir', () => { fs.mkdirSync(outDir(), { recursive: true }); return shell.openPath(outDir()); });

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
