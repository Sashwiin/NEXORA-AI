// Thin wrapper over the TinyFish CLI.
// Runs the CLI's JS entry directly (no cmd.exe shim, so no shell quoting of goal text).
// Inside Electron it reuses Electron's own Node runtime via ELECTRON_RUN_AS_NODE.
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function resolveCliEntry() {
  if (process.env.TINYFISH_CLI_ENTRY && fs.existsSync(process.env.TINYFISH_CLI_ENTRY)) {
    return process.env.TINYFISH_CLI_ENTRY;
  }
  const candidates = [];
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, 'npm', 'node_modules', '@tiny-fish', 'cli', 'dist', 'index.js'));
  }
  if (process.env.npm_config_prefix) {
    candidates.push(path.join(process.env.npm_config_prefix, 'node_modules', '@tiny-fish', 'cli', 'dist', 'index.js'));
    candidates.push(path.join(process.env.npm_config_prefix, 'lib', 'node_modules', '@tiny-fish', 'cli', 'dist', 'index.js'));
  }
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error('TinyFish CLI not found. Install it with "npm i -g @tiny-fish/cli" or set TINYFISH_CLI_ENTRY.');
  }
  return found;
}

function run(args, { timeoutMs = 180000 } = {}) {
  const entry = resolveCliEntry();
  const env = { ...process.env };
  if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = '1';
  const started = Date.now();
  return new Promise((resolve) => {
    execFile(process.execPath, [entry, ...args], { env, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true },
      (err, stdout, stderr) => {
        const ms = Date.now() - started;
        let json = null;
        try { json = JSON.parse(stdout); } catch { /* not JSON */ }
        resolve({ ok: !err && json !== null, json, stdout, stderr: String(stderr || ''), error: err ? String(err.message || err) : null, ms });
      });
  });
}

// Free tier.
function search(query, domains) {
  return run(['search', 'query', query, '--include-domains', domains.join(',')]);
}

// Free tier.
function fetchContent(url) {
  return run(['fetch', 'content', 'get', url, '--format', 'markdown']);
}

// Paid tier (~$0.016/step). Fresh session id on every call, as plan.md requires.
function agentRun({ url, goal, schema }) {
  return run([
    'agent', 'run', '--sync', '--browser-profile', 'stealth', '--no-capture-screenshots',
    '--session-id', crypto.randomUUID(),
    '--output-schema', JSON.stringify(schema),
    '--url', url, goal,
  ], { timeoutMs: 600000 });
}

module.exports = { run, search, fetchContent, agentRun, resolveCliEntry };
