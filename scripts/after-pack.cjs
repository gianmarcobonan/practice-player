'use strict';

// Windows afterPack: copy native DLLs next to Practice Player.exe so
// LoadLibrary finds them. Electron dlopen uses a \\?\ path, which makes
// Windows ignore sibling DLLs of onnxruntime_binding.node — the exe
// directory is always on the search path. Also drop an app-local copy of
// the VC++ 2015-2022 x64 runtime so a missing system redistributable
// does not crash the app at startup.

const fs = require('fs');
const path = require('path');

const VC_DLLS = [
  'vcruntime140.dll',
  'vcruntime140_1.dll',
  'msvcp140.dll',
  'msvcp140_1.dll',
  'msvcp140_2.dll',
];

function copyDllsFrom(fromDir, dest) {
  if (!fs.existsSync(fromDir)) return 0;
  let n = 0;
  for (const name of fs.readdirSync(fromDir)) {
    if (!name.toLowerCase().endsWith('.dll')) continue;
    fs.copyFileSync(path.join(fromDir, name), path.join(dest, name));
    n++;
  }
  return n;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const dest = context.appOutDir;
  const projectDir = context.packager.info.projectDir;
  const ortBin = path.join(projectDir, 'node_modules', 'onnxruntime-node', 'bin', 'napi-v3', 'win32', 'x64');
  const copiedOrt = copyDllsFrom(ortBin, dest);

  const sys32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
  let copiedVc = 0;
  for (const name of VC_DLLS) {
    const src = path.join(sys32, name);
    if (!fs.existsSync(src)) continue;
    fs.copyFileSync(src, path.join(dest, name));
    copiedVc++;
  }

  console.log(`afterPack: ${copiedOrt} DLL onnxruntime e ${copiedVc} DLL VC++ copiate in ${dest}`);
};
