// node tools/pack.mjs <www> <out folder> <version> <private key>: an update, ready to be put on the website.
// Writes <version>.bin, the encrypted zip, and latest.json, which names it. The format is that of
// @capgo/capacitor-updater 9: AES-128-CBC, the key and both checksums signed with RSA.
import { createCipheriv, createHash, privateEncrypt, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export function pack(www, out, version, keyFile) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a version: ${version}`);
  const key = readFileSync(keyFile, 'utf8');
  const tmp = mkdtempSync(join(tmpdir(), 'pack-'));
  execFileSync('zip', ['-qrX', join(tmp, 'a.zip'), '.'], { cwd: resolve(www) });
  const zip = readFileSync(join(tmp, 'a.zip'));
  rmSync(tmp, { recursive: true });
  const sha = (b) => createHash('sha256').update(b).digest();
  const aes = randomBytes(16), iv = randomBytes(16);
  const c = createCipheriv('aes-128-cbc', aes, iv);
  const bin = Buffer.concat([c.update(zip), c.final()]);
  const { shell } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  const feed = {
    version, shell, url: `${version}.bin`,
    checksum: privateEncrypt(key, Buffer.concat([sha(zip), sha(bin)])).toString('hex'),
    sessionKey: `${iv.toString('base64')}:${privateEncrypt(key, aes).toString('base64')}`,
  };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${version}.bin`), bin);
  writeFileSync(join(out, 'latest.json'), JSON.stringify(feed, null, 2) + '\n');
  return feed;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [www, out, version, key] = process.argv.slice(2);
  if (!key) throw new Error('node tools/pack.mjs <www> <out folder> <version> <private key>');
  const { version: inside } = { version: (readFileSync(join(www, 'home.js'), 'utf8').includes(`"${version}"`) ? version : '') };
  if (!inside) throw new Error(`${www} was not built as version ${version}`);
  pack(www, out, version, key);
  console.log(`${out}/${version}.bin`);
}
