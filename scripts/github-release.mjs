// Gives every version that is live on npm a git tag and a GitHub release, with its notes from
// CHANGELOG.md. A version is staged on npm first and goes live only once a maintainer approves
// it, so the release waits for npm instead of following the merge. Run by the Release workflow
// on every push to main, or by hand from the Actions tab right after an approval.
// Needs the full history (to find the commit of each version) and GH_TOKEN.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (command, args, input) =>
  execFileSync(command, args, { encoding: 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] }).trim();

const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
const response = await fetch(`https://registry.npmjs.org/${name}`);
if (!response.ok) throw new Error(`npm answered ${response.status} for ${name}`);
const { versions } = await response.json();

// Released versions only (npm keeps a 0.0.0-stage placeholder), oldest first, so the newest
// release ends up marked as the latest
const semver = (version) => version.split('.').map(Number);
const live = Object.keys(versions)
  .filter((version) => /^\d+\.\d+\.\d+$/.test(version) && version !== '0.0.0')
  .sort((a, b) => {
    const [x, y] = [semver(a), semver(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });

const tags = new Set(run('git', ['ls-remote', '--tags', 'origin']).split('\n').map((line) => line.split('refs/tags/')[1]));
const changelog = readFileSync('CHANGELOG.md', 'utf8');

for (const version of live) {
  const tag = `v${version}`;
  if (tags.has(tag)) continue;

  // The commit that first set this version in package.json
  const commit = run('git', ['log', '--reverse', '--format=%H', `-S"version": "${version}"`, '--', 'package.json']).split('\n')[0];
  if (!commit) {
    console.log(`${tag}: no commit sets this version, skipped`);
    continue;
  }

  const section = changelog.split(/^## /m).find((part) => part.startsWith(`${version}\n`));
  const notes = section ? section.slice(version.length).trim() : `See CHANGELOG.md.`;
  const body = `${notes}\n\n\`npm install ${name}@${version}\` · [npm](https://www.npmjs.com/package/${name}/v/${version})\n`;

  run('gh', ['release', 'create', tag, '--target', commit, '--title', tag, '--notes-file', '-'], body);
  console.log(`${tag}: released at ${commit.slice(0, 7)}`);
}
