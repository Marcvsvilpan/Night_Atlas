import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const paper = readFileSync(new URL('../../docs/research/2026-12-15-directional-calibration/paper.md', import.meta.url), 'utf8');
const sources = paper.split('\n').filter(line => line.startsWith('> '));
const formulas = [
  [String.raw`E=\frac{I(\theta,\varphi)\cos\theta}{R^2}=\frac{I(\theta,\varphi)h}{R^3},`, String.raw`R=\sqrt{r^2+h^2}`],
  [String.raw`P(r)=E(5)\times\left[\frac{R(5)}{R(r)}\right]^{3+n}`],
  [String.raw`\frac{|p-x|+|p-y|}{2}\geq\frac{|x-y|}{2}.`],
  [String.raw`G=\frac{|b-x|+|a-y|-|a-x|-|b-y|}{2}.`]
];
if (sources.length !== formulas.length) throw new Error('Review manuscript equation count');
function mathML(tex) {
  const html = execFileSync('pandoc', ['--math-method=mathml', '-f', 'markdown', '-t', 'html5', '--wrap=none'],
    { input: '$$' + tex + '$$', encoding: 'utf8' });
  return html.match(/<math .*?<\/math>/s)[0];
}
const equations = Object.fromEntries(sources.map((line, i) => [line, formulas[i].map(mathML)]));
writeFileSync(new URL('paper-math.json', import.meta.url), JSON.stringify(equations, null, 2) + '\n');
