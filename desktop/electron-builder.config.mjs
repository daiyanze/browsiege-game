// How the program for the computer is packed. tools/package.mjs runs it, after `bun build.mjs --site` and has put the lobby into dist/hall/.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const mac = process.platform === 'darwin';
// The Windows installer needs its uninstaller first. On a Mac electron-builder reads that out of the installer, on Linux it
// would run the installer in Wine for it. The reading works on Linux just as well.
if (process.platform === 'linux') createRequire(createRequire(import.meta.url).resolve('electron-builder'))('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;
// dist/server has server.js and near.js, each with what it needs in it.
// The icons are ready-made: the tool that electron-builder would make them with from one picture hangs under Bun.
export default {
  appId: 'io.github.daiyanze.browsiege',
  productName: 'Browsiege',
  extraMetadata: { version },
  directories: { output: '../dist/desktop' },
  files: ['main.js', 'preload.cjs', 'wires.js', 'house.js', 'icon.png', 'package.json', { from: '../dist/server', to: '.' }, { from: '../dist/site', to: 'site' }, { from: '../dist/hall', to: 'site/lobby' }],
  electronLanguages: ['en', 'en-US', 'zh_CN', 'zh-CN', 'fr', 'de', 'pt_BR', 'pt-BR'],
  npmRebuild: false,
  publish: null,
  win: { icon: 'icon.ico', target: { target: 'nsis', arch: 'x64' }, artifactName: 'browsiege-${version}-windows-setup.${ext}' },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false },
  // Only a Mac can make a .dmg, and sign the program at all. '-' is a signature without a name: an Apple account costs money.
  mac: { icon: 'icon.icns', target: { target: mac ? 'dmg' : 'zip', arch: ['arm64', 'x64'] }, category: 'public.app-category.games', identity: mac ? '-' : null, hardenedRuntime: false, extendInfo: { NSMicrophoneUsageDescription: 'To talk with friends in the same room, only while you have the microphone on.' }, artifactName: 'browsiege-${version}-mac-${arch}.${ext}' },
  linux: { icon: 'icon.png', target: { target: 'AppImage', arch: 'x64' }, category: 'Game', artifactName: 'browsiege-${version}-linux.${ext}' },
};
