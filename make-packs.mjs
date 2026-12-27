// Zips every folder in packs/ into dist-packs/<id>.zip, ready to import on the options page.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve('dist-packs');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const dir of readdirSync('packs')) {
  const { id, name } = JSON.parse(readFileSync(`packs/${dir}/pack.json`, 'utf8'));
  execFileSync('zip', ['-q', '-X', '-9', '-r', `${out}/${id}.zip`, '.'], { cwd: `packs/${dir}` });
  console.log(`${id}.zip  ${name}`);
}
