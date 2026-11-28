// Builds ../Resources/PetWeb/pet.html, one self-contained page (no network) that the app loads
// into a WKWebView, and machine.html, the capsule machine (machine/, PRD §5.4), which shows the pet
// by loading pet.html in a frame. Run `npm install && npm run build` here after changing anything
// in src/ or machine/.
//
// src/helpers.js, engine.js and live.js are copied unchanged from the 3D方案 expression preview
// (project files 健康宠物/3D方案/expressions-v2/src, helpers = the pet-svg3d block of the built
// preview page). src/decor.js (the wearable decorations, PRD §5.4) came from
// 健康宠物/3D方案/decor-v1/workbench/src, with the engine additions batch 2 needs (2026-11-28: hat hx,
// seatW and front; behind 'across' and side fy; flat tone, clipPet and petColorAt; pair and iconRot
// wardrobe icons). src/decor2.js is batch 2 (31 decorations, project files previews/decor-batch2-src)
// and must come after decor.js: it adds itself to DECOR and NECK_GEN. They are scripts that expect open-bot-avatar's functions in scope, so they are
// joined after the library imports into one module, then bundled as a classic script.
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, 'src', f), 'utf8');
const lib = (f) => `./node_modules/open-bot-avatar/dist/${f}`; // internal modules, not in the package's exports map
const imports = [
  `import { validateAvatar, pointerGaze, BASE_YAW, BASE_PITCH, renderAvatarScene, sceneFrame } from '${lib('index.js')}';`,
  `import { analyzeBody } from '${lib('validate.js')}';`,
  `import { bounds, insideRow, isInside } from '${lib('path.js')}';`,
  `import { erosionAt, faceRoom, insideDistance, buildVolume } from '${lib('volume.js')}';`,
  `import { contourLoops, loopsToPath } from '${lib('contour.js')}';`,
  `import { silhouetteSeams } from '${lib('seams.js')}';`,
  `import { preparedVolume, DEFAULT_DEPTH } from '${lib('render.js')}';`,
].join('\n');
const entry = [imports, src('helpers.js'), src('engine.js'), src('live.js'), src('decor.js'), src('decor2.js'), src('bridge.js')].join('\n;\n');

const out = await build({
  stdin: { contents: entry, resolveDir: here, sourcefile: 'pet-entry.js', loader: 'js' },
  bundle: true, format: 'iife', minify: true, target: ['safari16'], write: false, legalComments: 'none',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const license = '/*! open-bot-avatar 0.1.2 · MIT License · (c) 2026 Dominik Scholz */\n';
const page = src('page.html').replace('/*BUNDLE*/', () => license + js);
const dest = join(here, '..', 'Resources', 'PetWeb', 'pet.html');
mkdirSync(dirname(dest), { recursive: true });
writeFileSync(dest, page);
console.log(`pet.html ${(page.length / 1024).toFixed(0)} KB`);

// the capsule machine: one plain script and its stylesheet, no imports
const mfile = (f) => readFileSync(join(here, 'machine', f), 'utf8');
const mjs = (await transform(mfile('machine.js'), { loader: 'js', minify: true, target: 'safari16', legalComments: 'none' })).code.replace(/<\/script/gi, '<\\/script');
const mcss = (await transform(mfile('machine.css'), { loader: 'css', minify: true, target: 'safari16' })).code;
const machine = mfile('page.html').replace('/*CSS*/', () => mcss).replace('/*BUNDLE*/', () => mjs);
writeFileSync(join(dirname(dest), 'machine.html'), machine);
console.log(`machine.html ${(machine.length / 1024).toFixed(0)} KB`);
