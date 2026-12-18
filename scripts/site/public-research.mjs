import { study, renderPaper } from './paper.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const percent = value => {
  const n = value * 100;
  if (n === 0 || n >= .0001) return Number(n.toPrecision(4)) + '%';
  const [base, power] = n.toExponential(3).split('e');
  return base + ' × 10<sup>' + power.replace('-', '−') + '</sup>%';
};

export function benchmarkData(result) {
  const { generatedAt, runtime, checks, sourceHashes } = result;
  if (!result.allNumericalChecksPassed || !checks.length) throw new Error('Numerical checks did not pass');
  for (const c of checks) {
    const errors = c.cases.map(row => row[c.metric]);
    if (!c.passed || !errors.length || c.n !== errors.length ||
        !errors.every(x => Number.isFinite(x) && x >= 0) || Math.max(...errors) !== c.worst ||
        !Number.isFinite(c.tolerance) || c.worst > c.tolerance) {
      throw new Error('Inconsistent benchmark: ' + c.name);
    }
  }
  return { schema: 'night-atlas-benchmarks/1', generatedAt, runtime, checks,
    sourceHashes: Object.fromEntries(Object.entries(sourceHashes).filter(([file]) => !file.startsWith('docs/field/'))) };
}

function article({ generatedAt, checks }, title) {
  const total = checks.reduce((sum, c) => sum + c.n, 0);
  const mounted = checks.find(c => c.name === 'Mounted lamp sky radiance');
  const surface = checks.find(c => c.name === 'Surface transport refinement');
  const rows = checks.map(c => `        <tr>
          <th scope="row"><details><summary>${escape(c.name)}</summary><p>${escape(c.reference.replaceAll('; ', ', '))} Error expressed as ${c.units === 'relative' ? 'a relative difference' : 'a fraction of the full disk'}.</p></details></th>
          <td data-label="Cases">${c.n}</td><td data-label="Max. error">${percent(c.worst)}</td><td data-label="Tolerance">${percent(c.tolerance)}</td>
        </tr>`).join('\n');
  return `<article class="container-narrow research-paper benchmarks">
    <header class="research-header">
      <p class="section-label">Night Atlas · Research</p>
      <h1 id="research-title" tabindex="-1">Where should you measure light around a streetlamp?</h1>
      <p class="research-byline">Mark Vilpan · Sole project contributor</p>
      <p class="research-deck">Two paths can receive very different amounts of light at the same distance. Does keeping their readings separate improve predictions farther along each path?</p>
      <p><strong>Numerical checks passed.</strong> Independent field accuracy remains untested.</p>
    </header>
    <section class="study-part">
      <h2>Physical model</h2>
      <p>For a level meter, direct illuminance in lux is <strong>E = I h / R³</strong>. The lamp’s intensity I in candela depends on direction. The vertical gap h and slant distance R are in metres. A calibration reading estimates intensity along one ray. Transferring it farther along the path assumes that intensity stays constant.</p>
    <nav class="research-links" aria-label="Research tools">
      <a href="index.html#methods">Methods and equations</a>
      <a href="index.html#maths-calculator">Advanced analysis</a>
    </nav>
    </section>
    <section class="study-part">
      <h2>Computational experiments</h2>
      <p>We compared predictions at 8 and 12 m using 133 manufacturer files in 58 optical groups. We reserved iGuzzini and the Thorn PlurioD family for separate checks. Each group carries equal weight within a sample.</p>
      <figure class="path-chart">
        <figcaption>Mean absolute error relative to mean target lux</figcaption>
        <div class="path-controls">
          <label>Sample<select id="path-sample">${Object.entries(JSON.parse(read('research/v1/figure.json'))).map(([name,data])=>`<option value="${escape(JSON.stringify(data)).replaceAll('"','&quot;')}">${escape(name)}</option>`).join('')}</select></label>
          <label>Calibration radius<select id="path-radius"><option value="5">5 m</option><option value="9">9 m</option></select></label>
        </div>
        <div class="path-plot" id="path-plot" aria-live="polite"></div>
        <p>Each row gives the vertical gap. Lower error is better. The two paths are perpendicular.</p>
      </figure>
      <p>Matching lowered average error in each sample, but it sometimes lost. At a 6 m gap and 5 m calibration radius, one Thorn Avenue optic gave 37.39% error with matching and 32.64% with averaging.</p>
    <details class="research-fold" id="calibration-study">
      <summary>Study · Where should you measure light around a streetlamp?</summary>
      <h2>Choosing a distance and a direction</h2>
      <p>18 December 2026 · Simulation using 51 manufacturer files grouped into 12 optical blocks</p>
      <p>We used four evenly spaced readings to predict direct ground illumination at 8 and 12 m. Moving the readings from 5 to 9 m reduced mean normalized absolute error from 45.53% to 32.86%. With just one reading, the same move increased average error. These results still need testing at real lamps.</p>
    </details>
    </section>
    <section class="field-work" aria-labelledby="field-title">
      <h2 id="field-title">Independent field validation</h2>
      <p>No independent two-path results have been collected. Save predictions before measuring the target positions. Import paired predictions and measurements here for descriptive checks. Files stay in this browser.</p>
      <div class="field-actions">
        <label class="benchmark-download file-action">Open CSV<input id="validation-file" type="file" accept=".csv,text/csv" aria-describedby="validation-status"></label>
        <button id="clear-validation" type="button" class="btn" hidden>Clear data</button>
      </div>
      <details class="field-guide">
        <summary>Measurement and file requirements</summary>
        <p>Use a consistent instrument, orientation and procedure. Match predictions and readings at the same time and position. Record horizontal distance to the chosen lamp in metres. Keep calibration and evaluation stations separate.</p>
        <p>Use this header for a comma-separated file.</p>
        <code class="validation-header">${escape(read('research/v1/validation.csv').trim())}</code>
        <p>Use a distinct position_id for each station and a repeat number for each reading. Repeat rows must share the same prediction. Each session has equal weight. Enter urban or park, calibration or validation, and lx or mag/arcsec². Supply numerical predictions and measurements in the same unit. Optional columns record measurement uncertainty (one standard deviation), buildings, vegetation and surrounding lighting.</p>
        <p>For direct lux, isolate the same lamps and subtract background light. Sky comparisons require independently supplied predictions with matching background, spectral response and viewing direction. The map reports lamp radiance in W m⁻² sr⁻¹, which cannot be compared directly with total sky brightness in mag/arcsec².</p>
      </details>
      <p id="validation-status" role="status"></p>
      <div id="validation-output" hidden>
        <label>Quantity <select id="validation-unit"></select></label>
        <div id="validation-results"></div>
      </div>
    </section>
    <section class="study-part">
      <h2>Limitations and reproducibility</h2>
      <p>These simulations reuse angles and related optics. The files are a convenience sample. They cannot establish accuracy at an installed lamp, total sky brightness or which stars a person can see.</p>
      <p>Run <code>npm run research:all</code> to check the saved studies and regenerate the comparisons in memory. The project includes the derived data, source inventory, field tools and methods.</p>
    <details class="research-fold" id="verification">
      <summary>Numerical verification</summary>
    <section class="model-checks">
      <h2>Testing the light model</h2>
      <p class="section-label">Numerical checks <time datetime="${generatedAt}">${generatedAt.slice(0, 10)} UTC</time></p>
      <p class="research-deck">How closely do the planner’s calculations match known solutions? We tested ground illumination, building shadows and the light that reaches the sky.</p>
      <dl class="benchmark-summary">
        <div><dt>Groups passed</dt><dd>${checks.length} / ${checks.length}</dd></div>
        <div><dt>Case comparisons</dt><dd>${total}</dd></div>
        <div><dt>Largest change with finer surface sampling</dt><dd>${percent(surface.worst)}</dd></div>
      </dl>
    </section>
    <h2>Numerical results</h2>
    <p>Each row compares the largest difference in a group with its tolerance. Expand a test name to see the reference calculation. All errors are relative except shadow area, which uses the fraction of the full disk.</p>
    <table class="benchmark-table">
      <thead><tr><th scope="col">Test</th><th scope="col">Cases</th><th scope="col">Max. error</th><th scope="col">Tolerance</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
    <h2>Reading the results</h2>
    <p>For direct light, we compared the model with formulas and a separate numerical integration. For reflected light, we increased the sampling density over an eight-metre square. The change stayed below the ${percent(surface.tolerance)} tolerance in that scene.</p>
    <p>For ${mounted.n} mounted lamp cases, starting the upward-light integral at lamp height reduced the largest numerical difference from ${percent(Math.max(...mounted.cases.map(c=>c.previousError)))} to ${percent(mounted.worst)}. Both versions used identical lamp positions. These errors measure agreement with a separate calculation under the same physical assumptions.</p>
    <p>These tests establish numerical agreement for the cases shown. Real sites also depend on lamp output, local obstructions and background light. The planner estimates the contribution of the lamps you place. When we applied default lamp settings to two historical sites, the predicted ground light differed substantially from the reported readings. The original lighting scenes could not be reconstructed. Use these estimates to compare lighting scenarios. Measuring sky brightness at a site requires field calibration.</p>
    <h2>Reproduce the checks</h2>
    <p>Run <code>npm run research:check</code> from the project directory. The checks compare case inputs, reference values, errors and source file hashes.</p>
    </details>
    <details class="research-fold" id="previous-study">
      <summary>Previous study · Streetlight calibration</summary>
      <h2>${escape(title)}</h2>
      <p>Mark Vilpan · 16 December 2026</p>
      <a class="benchmark-download" href="paper.html">Read the paper</a>
    </details>
    </section>
  </article>`;
}

export function syncPublicResearch(check) {
  const data = benchmarkData(JSON.parse(read('docs/research/2026-12-11-numerical-accuracy/results.json')));
  for (const [file, hash] of Object.entries(data.sourceHashes)) {
    if (createHash('sha256').update(read(file)).digest('hex') !== hash) {
      throw new Error('Stale benchmark source: ' + file + '. Run npm run research:accuracy');
    }
  }
  const paper = renderPaper(read(study + '/paper.md'));
  const content = article(data, paper.title);
  const diagnostics = `<details class="research-fold" id="building-diagnostics">
      <summary>Building effects on the map</summary>
      <p>Compare the selected lamp with and without nearby buildings. The preview uses map tiles unless your scene includes saved geometry. Building heights may be estimated or missing.</p>
      <div id="building-experiment-result"></div>
    </details>`;
  const embeddedContent = content.replaceAll('href="index.html#', 'href="#')
    .replace('    <details class="research-fold" id="verification">', '    ' + diagnostics + '\n$&');
  const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Research — Night Atlas</title>
  <meta name="author" content="Mark Vilpan">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="research-document">
<main class="container-narrow">
  <nav><a href="index.html">Open planner</a></nav>
  ${content}
</main>
<script type="module">
  import { initValidation } from './js/ui/validation.js';
  initValidation();
</script>
</body>
</html>
`;
  const index = read('web/index.html');
  const marker = /<!-- public-research:start -->[\s\S]*?<!-- public-research:end -->/;
  if (!marker.test(index)) throw new Error('Missing public research section');
  const embedded = index.replace(marker, () => '<!-- public-research:start -->\n' + embeddedContent + '\n      <!-- public-research:end -->');
  for (const [name, text] of [['web/index.html', embedded], ['web/research.html', page], ['web/paper.html', paper.html], ['web/benchmarks.json', JSON.stringify(data, null, 2) + '\n']]) {
    if (!check) writeFileSync(resolve(root, name), text);
    else if (read(name) !== text) throw new Error('Stale public research in ' + name + '. Run npm run research:accuracy');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) syncPublicResearch(process.argv.includes('--check'));
