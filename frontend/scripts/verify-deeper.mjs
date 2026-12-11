// Verifies the TypeScript snippets of the topic "deeper layers" (backend/DevPath.Api/SeedData/deeper/*.json):
// each one is compiled with the project's TypeScript, run in Node with the project's rxjs and @angular/core,
// and what it prints must equal the output stored next to it. C# snippets are verified by
// backend/DevPath.Api.Tests (DeepLayerContentTests).
//
// Run: npm run verify:deeper            (Node 24+)
//      npm run verify:deeper -- --dump  (print what each snippet prints, to refresh the stored outputs)
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = join(dirname(fileURLToPath(import.meta.url)), '..');
const folder = join(frontend, '..', 'backend', 'DevPath.Api', 'SeedData', 'deeper');
const require = createRequire(join(frontend, 'package.json'));
const ts = require('typescript');
const dump = process.argv.includes('--dump');

// Bare imports resolve from the frontend's node_modules even though the compiled file lives in a temp folder.
const resolve = spec => import.meta.resolve(spec, `file:///${frontend.replaceAll('\\', '/')}/package.json`);
const work = mkdtempSync(join(tmpdir(), 'deeper-'));
let checked = 0;
const failures = [];

try {
  for (const file of readdirSync(folder).filter(f => f.endsWith('.json')).sort()) {
    for (const layer of JSON.parse(readFileSync(join(folder, file), 'utf8'))) {
      layer.snippets.forEach((s, i) => {
        if (s.language !== 'typescript') return;
        const id = `${layer.topic}#${i + 1}`;
        const js = ts.transpileModule(s.code, {
          compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
        }).outputText.replace(/from\s+'([^'.][^']*)'/g, (_, spec) => `from '${resolve(spec)}'`);
        const path = join(work, `${layer.topic}-${i + 1}.mjs`);
        writeFileSync(path, js);
        let output;
        try {
          output = execFileSync(process.execPath, ['--no-warnings', path], { encoding: 'utf8', timeout: 20000 });
        } catch (e) {
          output = `${e.stdout ?? ''}Unhandled exception. ${String(e.stderr).split('\n').find(l => /Error/.test(l)) ?? e.message}`;
        }
        output = output.replace(/\r\n/g, '\n').trimEnd();
        checked++;
        if (dump) console.log(`== ${id}\n${output}\n`);
        else if (output !== s.output.replace(/\r\n/g, '\n').trimEnd())
          failures.push(`${id} (${s.titleEn})\n  expected:\n${s.output}\n  actual:\n${output}`);
      });
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`${failures.length} of ${checked} TypeScript snippets print something else:\n\n${failures.join('\n\n')}`);
  process.exit(1);
}
console.log(`${checked} TypeScript snippets print the output shown.`);
