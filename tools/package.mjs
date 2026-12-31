// Everything that people install or run, from one command, into dist/package/:
//   bun run package                       the website, the extension, Windows, Mac and Android
//   bun run package web android           only these. There are: web, extension, windows, mac, linux, android, and pc for windows and mac
//   bun run package:preview               the same, but as a preview, into dist/preview/. It takes the same words
// A preview has the day and the commit in its version, and another name and icon. It is installed next to the released one and
// keeps its own saves. It never has the release signature and never updates itself.
// It installs what it needs from bun.lock by itself. Android also needs the Android SDK and Java 21, which it looks for first.
// It runs on a Mac or on Linux. See README, "打包".
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

process.chdir(resolve(import.meta.dirname, '..'));
const preview = process.argv.includes('--preview');
const OUT = preview ? 'dist/preview' : 'dist/package';
const { version: base } = JSON.parse(readFileSync('package.json', 'utf8'));
const now = new Date();
let version = base;
if (preview) {
  const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout?.trim() ?? '';
  const two = (n) => String(n).padStart(2, '0');
  version += `-preview.${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}-${git('rev-parse', '--short=7', 'HEAD') || 'nogit'}${git('status', '--porcelain') ? '-edited' : ''}`;
  // A phone only takes a newer number, so it is the minute. The builds read all of these, see app/tools/web.mjs, build.gradle and desktop/.
  Object.assign(process.env, { APP_PREVIEW: '1', APP_VERSION: version, APP_BUILD: String(Math.floor(now / 60000)), APP_FEED: '' });
  console.log(version);
}
const stop = (text) => { console.error(`\n${text}`); process.exit(1); };
const run = (cwd, cmd, args, env) => {
  const { status, error } = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  if (error || status) stop(`Failed: ${cmd} ${args.join(' ')}${error ? `\n${error.message}` : ''}`);
};
const say = (text) => console.log(`\n== ${text}`);

const ALL = ['web', 'extension', 'windows', 'mac', 'linux', 'android'];
const asked = process.argv.slice(2).filter((a) => a !== '--preview').flatMap((a) => (a === 'pc' ? ['windows', 'mac'] : [a]));
const wrong = asked.filter((a) => !ALL.includes(a));
if (wrong.length) stop(`There is no ${wrong.join(', ')}. There are: pc, ${ALL.join(', ')}`);
const want = new Set(asked.length ? asked : ALL.filter((a) => a !== 'linux'));
const desktop = ['windows', 'mac', 'linux'].filter((a) => want.has(a));

// ---- what has to be here already --------------------------------------------------
if (process.platform === 'win32') stop('This runs on a Mac or on Linux.');
if (spawnSync('zip', ['-v']).error) stop('The command zip is missing. On Debian or Ubuntu: sudo apt install zip');
const android = {};
if (want.has('android')) {
  const { ANDROID_HOME, ANDROID_SDK_ROOT } = process.env;
  const sdk = [ANDROID_HOME, ANDROID_SDK_ROOT, `${homedir()}/Library/Android/sdk`, `${homedir()}/Android/Sdk`].find((d) => d && existsSync(d));
  // Android Studio brings a Java of its own.
  const major = (home) => +(/version "(\d+)/.exec(spawnSync(home ? `${home}/bin/java` : 'java', ['-version'], { encoding: 'utf8' }).stderr ?? '')?.[1] ?? 0);
  const java = [process.env.JAVA_HOME, '', '/Applications/Android Studio.app/Contents/jbr/Contents/Home', '/opt/android-studio/jbr'].find((home) => home !== undefined && major(home) >= 21);
  const missing = [
    !sdk && 'the Android SDK. Install Android Studio and open it once, or set ANDROID_HOME',
    java === undefined && 'Java 21 or newer. Android Studio has one, or set JAVA_HOME',
  ].filter(Boolean);
  if (missing.length) stop(`For the Android app this is missing:\n  - ${missing.join('\n  - ')}\nEverything else works without: bun run package web extension pc`);
  Object.assign(android, { ANDROID_HOME: sdk }, java && { JAVA_HOME: java });
}

// ---- making it --------------------------------------------------------------------
say('Packages');
// The pages for browsers take a few of the app's packages as well.
for (const dir of ['.', (want.has('web') || want.has('android') || desktop.length) && 'app', desktop.length && 'desktop']) if (dir) run(dir, 'bun', ['install', '--frozen-lockfile']);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
/** A zip with one folder in it, so that unpacking makes no mess, and a newer version goes over the older one. */
const zip = (dir, folder, name, change) => {
  cpSync(dir, `${OUT}/${folder}`, { recursive: true });
  change?.(`${OUT}/${folder}`);
  run(OUT, 'zip', ['-q', '-X', '-9', '-r', name, folder]);
  rmSync(`${OUT}/${folder}`, { recursive: true });
};

if (want.has('extension')) {
  say('Extension');
  run('.', 'bun', ['build.mjs']);
  // Chrome tells unpacked extensions apart by their folder, and only takes numbers as the version.
  if (preview) zip('dist/extension', 'browsiege-preview', `browsiege-${version}-extension.zip`, (dir) => {
    const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8'));
    writeFileSync(`${dir}/manifest.json`, JSON.stringify({ ...manifest, name: `${manifest.name} Preview`, version_name: version }, null, 2));
    for (const s of [16, 32, 48, 128]) cpSync(`tools/preview/icon${s}.png`, `${dir}/icon${s}.png`);
  });
  else zip('dist/extension', 'browsiege', `browsiege-${version}-extension.zip`);
}
if (want.has('web') || desktop.length) {
  say('Website');
  run('.', 'bun', ['build.mjs', '--site']);
  if (want.has('web')) zip('dist/site', `browsiege-web${preview ? '-preview' : ''}`, `browsiege-${version}-web.zip`);
}
if (desktop.length) {
  // Friends meet in the lobby, which the website does not have: a browser cannot find them.
  run('.', 'bun', ['build.mjs', '--lobby', '--hall']);
  say(`Computer: ${desktop.join(', ')}`);
  rmSync('dist/desktop', { recursive: true, force: true });
  run('desktop', 'bun', ['--bun', 'electron-builder', '--config', 'electron-builder.config.mjs', ...desktop.map((d) => `--${d}`)]);
  for (const f of readdirSync('dist/desktop')) if (/\.(exe|dmg|zip|AppImage)$/.test(f)) cpSync(`dist/desktop/${f}`, `${OUT}/${f}`);
}
if (want.has('android')) {
  say('Android');
  // The release's own way signs and checks for a release.
  if (preview) {
    run('.', 'bun', ['build.mjs', '--app']);
    run('app', 'bun', ['--bun', 'cap', 'sync', 'android']);
    run('app/android', './gradlew', ['--no-daemon', '-q', 'assembleRelease'], { ...android, APP_KEYSTORE: '' });
  } else run('.', 'bun', ['tools/release.mjs', 'apk'], android);
  cpSync('app/android/app/build/outputs/apk/release/app-release.apk', `${OUT}/browsiege-${version}.apk`);
}

const files = readdirSync(OUT).sort();
writeFileSync(`${OUT}/SHA256SUMS.txt`, files.map((f) => `${createHash('sha256').update(readFileSync(`${OUT}/${f}`)).digest('hex')}  ${f}\n`).join(''));
say(OUT);
for (const f of files) console.log(`${(statSync(`${OUT}/${f}`).size / 1e6).toFixed(1).padStart(7)} MB  ${f}`);
if (want.has('mac') && process.platform !== 'darwin') console.log('\nThe Mac program is not signed, because only a Mac can do that. README, "打包", says how to open it.');
if (want.has('android') && !preview && !process.env.ANDROID_SIGNING) console.log('\nThe Android app has the sample signature: it does not install over a released one. For that, set ANDROID_SIGNING.');
