const { spawn } = require('node:child_process');

// Node 25 enables Web Storage by default, exposing `localStorage` as a
// non-functional stub during SSR. Next.js 15.3.9's DevOverlay calls
// `localStorage.getItem` in `getInitialScale` without verifying that
// methods exist, which throws TypeError and 500s every page in dev.
// Disable the stub for the dev process; the browser still gets a real one.
const nodeOptions = [process.env.NODE_OPTIONS, '--no-experimental-webstorage']
  .filter(Boolean)
  .join(' ');

const child = spawn(
  process.execPath,
  [require.resolve('next/dist/bin/next'), 'dev', '--port', '3001'],
  { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: nodeOptions } },
);

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
