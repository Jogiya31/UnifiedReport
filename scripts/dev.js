import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const backendDir = path.resolve(rootDir, 'backend');
const frontendDir = path.resolve(rootDir, 'frontend');
const backendPort = process.env.BACKEND_PORT || '5000';
const frontendPort = process.env.PORT || '3000';

const viteBin = path.resolve(frontendDir, 'node_modules/vite/bin/vite.js');

const backendProc = spawn(process.execPath, ['server.js'], {
  cwd: backendDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: backendPort,
    BACKEND_PORT: backendPort,
  },
});

const frontendProc = spawn(
  process.execPath,
  [viteBin, '--port', frontendPort, '--host', '0.0.0.0'],
  {
    cwd: frontendDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: frontendPort,
      BACKEND_PORT: backendPort,
    },
  }
);

let shuttingDown = false;

function shutdown(signalOrCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (!backendProc.killed) backendProc.kill('SIGTERM');
  if (!frontendProc.killed) frontendProc.kill('SIGTERM');

  setTimeout(() => {
    process.exit(typeof signalOrCode === 'number' ? signalOrCode : 0);
  }, 150);
}

backendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`Backend server exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});

frontendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`Frontend Vite server exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
