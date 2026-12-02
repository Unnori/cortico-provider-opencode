/**
 * Deterministic WebUI bundle builder for `cortico-provider-opencode`.
 *
 * Outputs fixed `dist/webui.js` and `dist/webui.css` (LF-normalized) to stay 100% compatible with
 * the registered npm Trusted Publishing workflow (`.github/workflows/publish.yml`), while enforcing
 * zero runtime `cortico/*` imports in the browser bundle.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = new URL('../', import.meta.url);
const entryTs = fileURLToPath(new URL('src/webui/client.ts', root));
const entryCss = fileURLToPath(new URL('src/webui/style.css', root));
const distDir = fileURLToPath(new URL('dist/', root));

const normalizeLf = (text) => text.replace(/\r\n?/g, '\n');

const result = await esbuild.build({
  entryPoints: [entryTs],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  external: ['cortico/*'],
  loader: { '.css': 'empty' },
});

const jsFile = result.outputFiles.find((f) => f.path.endsWith('.js')) ?? result.outputFiles[0];
if (!jsFile) throw new Error('esbuild produced no JavaScript output');
const jsText = normalizeLf(jsFile.text);
if (/\bfrom\s*['"]cortico\//.test(jsText) || /\bimport\s*\(\s*['"]cortico\//.test(jsText)) {
  throw new Error('Browser bundle must not contain runtime imports from cortico/* (use import type only)');
}

const cssText = existsSync(entryCss) ? normalizeLf(readFileSync(entryCss, 'utf8')) : '';

mkdirSync(distDir, { recursive: true });
writeFileSync(new URL('dist/webui.js', root), jsText, 'utf8');
writeFileSync(new URL('dist/webui.css', root), cssText, 'utf8');

console.log(`Built dist/webui.js (${Buffer.byteLength(jsText, 'utf8')} B) and dist/webui.css (${Buffer.byteLength(cssText, 'utf8')} B)`);
