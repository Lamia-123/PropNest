// Entry point: checks the Node version before loading the server (which needs node:sqlite).
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`\nPropNest needs Node.js 22.13 or newer (you have ${process.versions.node}).`);
  console.error('Download the current LTS from https://nodejs.org and run `npm start` again.\n');
  process.exit(1);
}

// node:sqlite prints an "experimental" warning on every start; hide only that one.
const emit = process.emitWarning;
process.emitWarning = function (warning, ...args) {
  const type = typeof args[0] === 'string' ? args[0] : args[0]?.type;
  if (type === 'ExperimentalWarning' && /SQLite/i.test(String(warning))) return;
  return emit.call(this, warning, ...args);
};

if (process.argv.includes('--seed')) {
  process.argv.push('--reset');
  await import('./seed.js');
} else {
  await import('./server.js');
}
