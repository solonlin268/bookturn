// Sends the current version to npm's stage queue: it goes live only once a maintainer approves
// it on npmjs.com (or with `npm stage approve`) with two-factor authentication. The Release
// workflow runs this on every push to main, so a version that is already on npm, or already
// waiting there, is left alone.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const spec = `${name}@${version}`;
// Staging needs npm 11.15 or newer, newer than the one that comes with Node
const npm = (...args) => execFileSync('npx', ['-y', 'npm@latest', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

let published = false;
try {
  published = npm('view', spec, 'version').trim() === version;
} catch {
  // 404: not on npm yet
}
if (published) {
  console.log(`${spec} is already on npm`);
  process.exit(0);
}

execFileSync('pnpm', ['build'], { stdio: 'inherit' });
try {
  process.stdout.write(npm('stage', 'publish', '--access', 'public'));
} catch (error) {
  const output = `${error.stdout ?? ''}${error.stderr ?? ''}`;
  // A staged version doesn't show in `npm view`, so a later push to main tries it again
  if (/previously staged|already staged|already been staged/i.test(output)) {
    console.log(`${spec} is already waiting for approval on npm`);
    process.exit(0);
  }
  process.stderr.write(output);
  process.exit(1);
}
console.log(`\n${spec} is staged. Approve it on https://www.npmjs.com/package/${name} or with:\n  npx npm@latest stage list\n  npx npm@latest stage approve <stage-id>`);
