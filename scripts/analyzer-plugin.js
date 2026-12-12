// Vite dev plugin: starts the local analysis server (analyzer/) with `npm run dev` and stops it on exit.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'analyzer');
const HEALTH = 'http://127.0.0.1:5180/health';

async function alive() {
  try {
    return (await fetch(HEALTH, { signal: AbortSignal.timeout(800) })).ok;
  } catch {
    return false;
  }
}

// Vite re-imports this file on every config restart, so the child and the exit hooks live on
// globalThis: a restart must neither kill the running analyzer nor spawn a second one.
const G = (globalThis.__fretlineAnalyzer ??= { child: null, hooked: false });
const stop = () => {
  if (G.child && G.child.exitCode === null) G.child.kill('SIGTERM');
  G.child = null;
};

export function analyzerPlugin() {
  return {
    name: 'fretline-analyzer',
    apply: 'serve',
    async configureServer(server) {
      if (process.env.VITEST || process.env.FRETLINE_NO_ANALYZER) return;
      const log = (m) => server.config.logger.info('[analyzer] ' + m, { timestamp: true });
      if (!existsSync(path.join(DIR, '.venv')) || !existsSync(path.join(DIR, 'vendor', 'BTC-ISMIR19'))) {
        log('설치되지 않음 — 자동 분석을 쓰려면 npm run analyzer:setup 후 다시 실행');
        return;
      }
      // Two quick restarts can overlap here; the flag keeps them from spawning two servers.
      if (G.child || G.checking) return;
      G.checking = true;
      const up = await alive();
      G.checking = false;
      if (up || G.child) {
        log('이미 실행 중 (127.0.0.1:5180)');
        return;
      }
      const child = (G.child = spawn('uv', ['run', 'uvicorn', 'server:app', '--host', '127.0.0.1', '--port', '5180', '--log-level', 'warning'], {
        cwd: DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
      }));
      const relay = (d) =>
        String(d)
          .split(/[\r\n]+/)
          .filter((l) => l.trim() && !/^\s*[\d.]+%\s*$/.test(l))
          .forEach((l) => log(l));
      child.stdout.on('data', relay);
      child.stderr.on('data', relay);
      child.on('error', (e) => {
        log('시작 실패: ' + e.message + ' (uv가 설치돼 있는지 확인)');
        // A spawn failure (ENOENT) never emits 'exit': forget the child so a later restart retries.
        if (G.child === child) G.child = null;
      });
      child.on('exit', (code) => {
        if (code) log('종료됨 (코드 ' + code + ')');
        if (G.child === child) G.child = null;
      });
      log('시작하는 중… (모델 로딩에 몇 초 걸려요)');
      const started = Date.now();
      const wait = setInterval(async () => {
        if (G.child !== child || Date.now() - started > 120000) return clearInterval(wait);
        if (await alive()) {
          clearInterval(wait);
          log('준비됨 — 곡 편집 화면에서 자동 분석을 쓸 수 있어요');
        }
      }, 1000);
      if (!G.hooked) {
        G.hooked = true;
        process.once('exit', stop);
        for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
          process.once(sig, () => {
            stop();
            process.exit(0);
          });
        }
      }
    },
  };
}
