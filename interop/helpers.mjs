import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';

export function bin(name) {
  const dir = process.env.INTEROP_BIN;
  if (!dir) throw new Error('set INTEROP_BIN to the directory with the built binaries (run interop/run.sh)');
  return join(dir, name);
}

export function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

// Starts `command` with a free port appended and waits until /mcp answers.
export async function startHttp(command, path = '/mcp') {
  const port = await freePort();
  const [file, ...args] = command;
  const child = spawn(file, [...args, String(port)], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => (stderr += chunk));
  const exited = new Promise(resolve => child.once('exit', resolve));
  const url = `http://127.0.0.1:${port}${path}`;
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error(`${file} exited with ${child.exitCode}: ${stderr}`);
    try {
      await fetch(url, { method: 'GET' });
      break;
    } catch {
      if (i === 100) {
        child.kill();
        throw new Error(`${file} did not listen on ${port}: ${stderr}`);
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  return {
    url,
    stop: async () => {
      if (child.exitCode === null) child.kill();
      await exited;
    }
  };
}

// Runs a binary to completion and returns its exit code, stdout and stderr.
export function run(file, args, env = {}) {
  return new Promise(resolve => {
    execFile(file, args, { env: { ...process.env, ...env }, timeout: 20000 }, (error, stdout, stderr) => {
      resolve({ code: error ? (error.code ?? 1) : 0, stdout, stderr });
    });
  });
}
