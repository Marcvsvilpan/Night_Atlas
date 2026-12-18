import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
// Use an installed KaTeX package, or an explicit local ESM module path.
const module = process.env.KATEX_MODULE;
const { default: katex } = module ? await import(pathToFileURL(module).href) : await import('katex');
const reference = readFileSync(new URL('../../docs/maths/REFERENCE.md', import.meta.url), 'utf8');
const equations = [...reference.matchAll(/^\$\$\n([\s\S]*?)\n\$\$/gm)].map(m => m[1]);
const rendered = Object.fromEntries(equations.map(source => [source, katex.renderToString(source, { displayMode:true, output:'mathml', throwOnError:true, strict:'error', trust:false })]));
writeFileSync(new URL('../../docs/maths/equations-mathml.json', import.meta.url), JSON.stringify({ renderer:'KaTeX ' + katex.version, equations:rendered }, null, 2) + '\n');
console.log('Rendered ' + equations.length + ' equations. Run npm run maths:sync.');

