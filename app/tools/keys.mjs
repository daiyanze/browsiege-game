// node tools/keys.mjs <folder>: makes the pair of keys that updates are signed with. The private one signs and
// must never be in the repository: whoever has it can put code on every phone. The public one goes into the app.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
const dir = process.argv[2];
if (!dir) throw new Error('where to?');
if (existsSync(`${dir}/update-private.pem`)) throw new Error('there is a key already: apps in use would no longer take updates');
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
writeFileSync(`${dir}/update-private.pem`, privateKey.export({ type: 'pkcs1', format: 'pem' }), { mode: 0o600 });
writeFileSync(`${dir}/update-public.pem`, publicKey.export({ type: 'pkcs1', format: 'pem' }));
