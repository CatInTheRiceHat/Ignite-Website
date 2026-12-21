// Runs Email Studio's Moodle plugin on a stand-in for Moodle: to try it before it goes on the real site, and for the
// browser checks. It never touches the live Moodle, and what you save is thrown away when it stops.
// Usage: npm run build:moodle-emails && node scripts/preview-moodle-emails.mjs [--port 8792]
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flag = process.argv.indexOf('--port');
const port = (flag > 0 && Number(process.argv[flag + 1])) || 8792;
const plugin = path.join(root, 'moodle/local/ignite_emails');
if (!existsSync(path.join(plugin, 'app/studio.js'))) {
  console.error('Email Studio has not been built for Moodle yet. Run: npm run build:moodle-emails');
  process.exit(1);
}

// The plugin's pages load ../../config.php, so the plugin is copied into a pretend Moodle folder beside a stand-in config.
const site = path.join(tmpdir(), `ignite-emails-standin-${port}`);
rmSync(site, { recursive: true, force: true });
cpSync(path.join(root, 'tests/moodle/emails-standin'), site, { recursive: true });
cpSync(plugin, path.join(site, 'local/ignite_emails'), { recursive: true });
mkdirSync(path.join(site, '_data'));

const url = `http://127.0.0.1:${port}`;
// One PHP process, and no workers: workers outlive the process that started them and keep the port.
const { PHP_CLI_SERVER_WORKERS: _workers, ...environment } = process.env;
const server = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', site, path.join(site, 'router.php')], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: {
    ...environment,
    IGNITE_EMAILS_STANDIN_DATA: path.join(site, '_data'),
    IGNITE_EMAILS_STANDIN_PUBLIC: path.join(root, 'public'),
    IGNITE_EMAILS_STANDIN_URL: url,
    IGNITE_EMAILS_STANDIN_ARTWORK: url,
  },
});
console.log(`Stand-in Moodle with Email Studio: ${url}/admin/search.php`);

const tidy = () => rmSync(site, { recursive: true, force: true });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { server.kill(); tidy(); process.exit(0); });
server.on('exit', (code) => { tidy(); process.exit(code ?? 1); });
