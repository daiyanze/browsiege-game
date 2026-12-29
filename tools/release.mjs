// Releases the game. .github/workflows/release.yml runs the steps in this order; see README, "发布".
//   node tools/release.mjs check     is there a version to release? Writes go=true or go=false for the workflow
//   node tools/release.mjs apk       the Android app, signed
//   node tools/release.mjs pack      the extension from dist/ and the app into dist-release/, with their checksums
//   node tools/release.mjs publish   the tag here, the release page in the public repository
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const PUBLIC = process.env.RELEASE_REPO || 'daiyanze/browsiege';
const SOURCE = process.env.GITHUB_REPOSITORY || 'daiyanze/browsiege-game';
const OUT = 'dist-release';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const version = json('package.json').version;
const tag = `v${version}`;
const notes = `releases/${version}.md`;

const stop = (text) => {
  console.error(process.env.GITHUB_ACTIONS ? `::error::${text}` : text);
  process.exit(1);
};
const gh = (args, token) =>
  execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: token ? { ...process.env, GH_TOKEN: token } : process.env });
/** Like gh(), but null when the thing is not there. Any other failure still stops the run. */
const find = (args, token) => {
  try {
    return gh(args, token);
  } catch (e) {
    if (/HTTP 404/.test(e.stderr)) return null;
    throw e;
  }
};
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
};

function check() {
  const answer = (go, why) => {
    console.log(why);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `go=${go}\nversion=${version}\n`);
  };
  if (!/^\d+\.\d+\.\d+$/.test(version)) stop(`package.json: ${version} is not a version like 0.19.0`);
  const lock = json('package-lock.json');
  for (const [file, v] of [['static/manifest.json', json('static/manifest.json').version], ['app/app.json', json('app/app.json').version], ['package-lock.json', lock.version], ['package-lock.json (packages)', lock.packages[''].version]]) {
    if (v !== version) stop(`package.json says ${version}, ${file} says ${v}`);
  }
  if (!existsSync(notes)) {
    // The commit before this one: the old main after a merge, the target branch in a pull request.
    const before = JSON.parse(execFileSync('git', ['show', 'HEAD^1:package.json'], { encoding: 'utf8' })).version;
    if (before !== version) stop(`The version went from ${before} to ${version}, but ${notes} is missing`);
    return answer(false, `${version} has no ${notes}: nothing to release`);
  }
  if (!readFileSync(notes, 'utf8').trim()) stop(`${notes} is empty`);
  if (find(['api', `repos/${PUBLIC}/releases/tags/${tag}`])) return answer(false, `${tag} is already out`);
  const last = find(['api', `repos/${PUBLIC}/releases/latest`, '--jq', '.tag_name'])?.trim();
  if (last && !newer(version, last.slice(1))) stop(`${version} is not newer than ${last}, which is already out`);
  answer(true, `${tag} is new`);
}

const APK = 'app/android/app/build/outputs/apk/release/app-release.apk';
/** What the APK says about itself: its version and the fingerprint of the key it is signed with. */
function look() {
  const dir = `${process.env.ANDROID_HOME}/build-tools`;
  const tools = `${dir}/${readdirSync(dir).filter((d) => /^[\d.]+$/.test(d)).sort((a, b) => (newer(a, b) ? 1 : -1)).pop()}`;
  const [, code, name] = /versionCode='(\d+)' versionName='([^']+)'/.exec(execFileSync(`${tools}/aapt2`, ['dump', 'badging', APK], { encoding: 'utf8' }));
  const [, cert] = /certificate SHA-256 digest: (\w+)/.exec(execFileSync(`${tools}/apksigner`, ['verify', '--print-certs', APK], { encoding: 'utf8' }));
  return { code, name, cert };
}

function apk() {
  // ANDROID_SIGNING is one line, the password and the key store in base64: password:base64
  const secret = (process.env.ANDROID_SIGNING || '').trim();
  const releasing = process.env.GITHUB_REF === 'refs/heads/main';
  if (!secret && releasing) stop('The secret ANDROID_SIGNING is missing: without it the app cannot be signed');
  const env = { ...process.env, ANDROID_SIGNING: '', APP_BUILD: '' };
  const store = `${process.env.RUNNER_TEMP || '/tmp'}/release.p12`;
  if (secret) {
    const cut = secret.indexOf(':');
    writeFileSync(store, Buffer.from(secret.slice(cut + 1), 'base64'), { mode: 0o600 });
    Object.assign(env, { APP_KEYSTORE: store, APP_KEYSTORE_PASSWORD: secret.slice(0, cut) });
    if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${env.APP_KEYSTORE_PASSWORD}`);
  }
  try {
    const run = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, env, stdio: 'inherit' });
    run('.', 'node', 'build.mjs', '--app');
    run('app', 'npx', 'cap', 'sync', 'android');
    run('app/android', './gradlew', '--no-daemon', '-q', 'assembleRelease');
  } finally {
    rmSync(store, { force: true });
  }
  const { code, name, cert } = look();
  if (name !== version) stop(`The app is ${name}, not ${version}`);
  const ours = cert === readFileSync('app/keys/android-cert.sha256', 'utf8').trim();
  if (secret && !ours) stop(`The app is signed with another key than app/keys/android-cert.sha256 names: ${cert}`);
  console.log(`${name} (${code}), signed ${ours ? 'for release' : 'as a sample, because ANDROID_SIGNING is not set'}`);
}

function pack() {
  const built = json('dist/manifest.json').version;
  if (built !== version) stop(`dist/ is ${built}, not ${version}: build it again`);
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT);
  // One folder inside the zip, so that a newer version is unpacked over the older one and keeps its save.
  cpSync('dist', `${OUT}/browsiege`, { recursive: true });
  execFileSync('zip', ['-q', '-X', '-9', '-r', `browsiege-${version}.zip`, 'browsiege'], { cwd: OUT });
  rmSync(`${OUT}/browsiege`, { recursive: true });
  cpSync(APK, `${OUT}/browsiege-${version}.apk`);
  const sums = readdirSync(OUT).map((f) => `${createHash('sha256').update(readFileSync(`${OUT}/${f}`)).digest('hex')}  ${f}\n`).join('');
  writeFileSync(`${OUT}/SHA256SUMS.txt`, sums);
  console.log(sums.trim());
}

function publish() {
  const { RELEASE_TOKEN: token, GITHUB_SHA: sha } = process.env;
  if (!token) stop(`The secret RELEASE_TOKEN is missing: it is what lets this repository write releases in ${PUBLIC}`);
  // A run that broke off leaves a draft that nobody sees. It is made again from the start.
  const drafts = gh(['api', `repos/${PUBLIC}/releases?per_page=100`, '--jq', `.[]|select(.draft and .tag_name=="${tag}").id`], token);
  for (const id of drafts.split('\n').filter(Boolean)) gh(['api', '-X', 'DELETE', `repos/${PUBLIC}/releases/${id}`], token);
  const files = readdirSync(OUT).map((f) => `${OUT}/${f}`);
  gh(['release', 'create', tag, '--repo', PUBLIC, '--draft', '--target', 'main', '--title', `Browsiege ${version}`, '--notes-file', notes, ...files], token);
  const old = find(['api', `repos/${SOURCE}/git/ref/tags/${tag}`, '--jq', '.object.sha'])?.trim();
  if (old && old !== sha) stop(`${tag} already marks another commit here (${old})`);
  if (!old) gh(['api', `repos/${SOURCE}/git/refs`, '-f', `ref=refs/tags/${tag}`, '-f', `sha=${sha}`]);
  gh(['release', 'edit', tag, '--repo', PUBLIC, '--draft=false', '--latest'], token);
  const url = `https://github.com/${PUBLIC}/releases/tag/${tag}`;
  console.log(url);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `[Browsiege ${version}](${url})\n`);
}

const step = { check, apk, pack, publish }[process.argv[2]];
if (!step) stop('check, apk, pack or publish?');
try {
  step();
} catch (e) {
  stop(String(e.stderr || e.message).trim());
}
