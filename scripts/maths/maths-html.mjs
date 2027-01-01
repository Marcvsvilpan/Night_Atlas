import { readFileSync } from 'node:fs';
const rendered = JSON.parse(readFileSync(new URL('../../docs/maths/equations-mathml.json', import.meta.url), 'utf8')).equations;
function renderEquation(source) {
  if (!rendered[source]) throw new Error('Equation changed: regenerate MathML with npm run maths:render');
  return rendered[source];
}
export const analysisHeading = '## Research analysis models';

export function citedProse(text, escape, link, prose = escape) {
  let result = '', offset = 0;
  // Some DOI suffixes include a parenthesized publication year.
  for (const match of text.matchAll(/\[([^\]]+)\]\((https:\/\/[a-zA-Z0-9.-]+\/(?:[a-zA-Z0-9./_?=-]|\(\d+\))+)\)/g)) {
    result += prose(text.slice(offset, match.index)) + link(escape(match[1]), match[2]);
    offset = match.index + match[0].length;
  }
  return result + prose(text.slice(offset));
}
export const guideLine = /^\*\*(Core|Model|Detail|Legacy) \((\d+(?:–\d+)?)\)\*\* (.+)$/;
export const originLine = /^\*\*(Source|Adaptation|Derivation|Night Atlas)\*\* (.+)$/;
// Compact navigation labels retain the original headings as stable fragment IDs.
const shortHeadings = {
  'Lamp output and angular photometry': 'Lamp photometry',
  'Ray obstruction and skyline': 'Obstructions',
  'Planning and field geometry gates': 'Observing criteria',
  'Directional single scattering': 'Single scattering',
  'Quadrature and one diffuse reflection': 'Diffuse reflection',
  'Spectral bins, receiver lux and total background': 'Spectrum and background',
  'Ground preview and shadow statistics': 'Ground and shadows',
  'Instrumental aperture photometry': 'Aperture photometry',
  'Detection classification contract': 'Detection criteria',
  'Scene comparison and exact UTC': 'Scenes and UTC',
  'Field integration and paired statistics': 'Paired observations',
  'Retained visual heuristic and satellite bins': 'Legacy estimates',
  'Calibrated visual stellar limit': 'Calibrated stellar limit',
  'Automatic research stellar limit': 'Stellar limit and visibility',
  'Research analysis models': 'Research models',
  'Monte Carlo uncertainty propagation': 'Monte Carlo uncertainty',
  'Global sensitivity and interactions': 'Global sensitivity',
  'Measured luminaire photometry': 'Measured photometry',
  'Spectral emission and instrument response': 'Spectral response',
  'Vertical atmosphere and wavelength dependence': 'Atmospheric extinction',
  'Terrain, trees and seasonal shielding': 'Terrain and trees',
  'Multiple scattering and surface reflections': 'Scattering and reflections',
  'All-sky radiance and angular integration': 'All-sky radiance',
  'Independent field validation': 'Field validation',
  'Inverse estimation and identifiability': 'Inverse estimation',
  'Lighting design under constraints': 'Lighting design',
  'Independent benchmarks and reproducibility': 'Benchmarks',
  'Moonlight in the planner': 'Moonlight'
};
const captions = {
  '1–2': 'Lamp output and beam intensity',
  3: 'Direct illuminance',
  4: 'How lux changes with distance',
  '5–6': 'Calibration from one direct reading',
  '7–8': 'From geographic to local coordinates',
  9: 'Map projection',
  10: 'Footprint area',
  11: 'Nearest point on a segment',
  12: 'Sightline direction',
  '13–14': 'Ray intersections with planes and finite walls',
  15: 'Skyline clearance',
  16: 'Coordinates at observing date',
  17: 'Moon separation',
  18: 'Air mass and transmission',
  '19–20': 'Sun, transmission and Moon checks',
  '21–22': 'Rayleigh scattering in one layer',
  23: 'Scattered radiance',
  '24–26': 'Logarithmic sampling and weights',
  27: 'Surface grid',
  '28–29': 'Incident power and diffuse reflection',
  30: 'Power balance',
  31: 'Spectral normalization',
  32: 'Illuminance at the receiver',
  33: 'Total sky background',
  34: 'Preview radius',
  35: 'Blocked light',
  '36–38': 'Disk illuminance and shadow area',
  39: 'Wall sample heights',
  '40–41': 'Diffuse packets and open sky',
  42: 'Magnification and exit pupil',
  '43–44': 'Aperture noise and detection limit',
  45: 'Exposure and limiting magnitude',
  '46–48': 'Detection interval relative to the threshold',
  49: 'Change from baseline',
  50: 'Minutes since noon UTC',
  '51–52': 'Field of view and paired exposures',
  53: 'Uncertainty of a difference',
  54: 'Paired prediction errors',
  '55–57': 'Historical sky and stellar limit',
  58: 'Mean surface brightness',
  59: 'Numerical convergence',
  60: 'Limit from a reference star',
  61: 'Effective aperture and gain',
  '62–63': 'Sky brightness and stellar limit',
  64: 'Visibility margin',
  65: 'Random input draws',
  '66–67': 'Percentiles, spread and central interval',
  '68–69': 'Sensitivity indices and paired estimates',
  70: 'Directional intensity',
  71: 'Integrated luminous flux',
  '72–73': 'Spectral intensity and visual response',
  74: 'Detected electrons',
  '75–76': 'Extinction by wavelength and altitude',
  77: 'Optical depth and transmission',
  '78–79': 'Terrain and foliage transmission',
  80: 'Radiative transfer',
  '81–82': 'Diffuse exchange and reciprocity',
  '83–84': 'All-sky radiance and horizontal irradiance',
  '85–86': 'Prediction errors and residual uncertainty',
  87: 'Interval coverage',
  88: 'Lamp strength estimation',
  '89–90': 'Design objective and receiver constraints',
  91: 'Numerical tolerances',
  '92–93': 'Lunar illumination and scattered light',
  94: 'Sky brightness with moonlight'
};

const escape = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

// Retain every original fragment even when several steps share a display.
function equationNumbers(label) {
  const [first, last = first] = label.split('–').map(Number);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}
const equationIds = new Set(Object.keys(captions).flatMap(equationNumbers));

function originHtml(line, numbers) {
  const count = numbers[0];
  const origin = line.match(originLine);
  if (!origin) throw new Error('Missing source or derivation for equation ' + count);
  const [, kind, note] = origin;
  let cited = false;
  function citation(label, url) {
    cited = true;
    return '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
  }
  function crossReferences(text) {
    return escape(text).replace(/\b([Ee]quation (\d+))\b/g, (_, label, number) => {
      if (!equationIds.has(+number) || numbers.includes(+number) || String(+number) !== number) throw new Error('Invalid equation reference: ' + label);
      return '<a href="#equation-' + number + '">' + label + '</a>';
    });
  }
  const prose = citedProse(note, escape, citation, crossReferences);
  if (prose.includes('](') || (!cited && (kind === 'Source' || kind === 'Adaptation'))) {
    throw new Error('Check citation link for equation ' + count);
  }
  return '<p class="maths-origin"><strong>' + kind + '</strong> ' + prose + '</p>';
}

export function referenceHtml(reference) {
  const slug = s => 'maths-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  const contents = [];
  let html = '', analysis = false, topic = 0, sectionCount = 0, count = 0;
  let guide, equation = null, rowTag, numbers;
  for (const line of reference.split('\n')) {
    if (rowTag && line.trim()) {
      html += originHtml(line, numbers) + '</' + rowTag + '>\n';
      rowTag = null;
    } else if (line === '$$') {
      if (equation === null) equation = [];
      else {
        const source = equation.join('\n');
        if (!guide) throw new Error('Missing assessment for equation ' + (count + 1));
        const [, tier, number] = guide;
        if (!captions[number]) throw new Error('Missing web caption for equation ' + number);
        numbers = equationNumbers(number);
        if (numbers[0] !== count + 1) throw new Error('Out of order equation assessment ' + number);
        count = numbers.at(-1);
        const folded = tier === 'Detail' || tier === 'Legacy';
        const tag = folded ? 'details' : 'div';
        const caption = folded ? 'summary' : 'p';
        const id = 'equation-' + numbers[0];
        const aliases = numbers.slice(1).map(n => '<span id="equation-' + n + '"></span>').join('');
        html += '<' + tag + ' class="maths-equation-row" id="' + id + '">' +
          '<' + caption + ' class="maths-guide">' + aliases + '<a class="equation-index" href="#' + id + '" aria-label="Link to equation ' + number + '">(' + number + ')</a> ' +
          escape(captions[number]) + '</' + caption + '>' +
          '<div class="method-equation" tabindex="0" role="region" aria-label="Equation ' + number + '">' + renderEquation(source) + '</div>';
        rowTag = tag;
        guide = null;
        equation = null;
      }
    } else if (equation !== null) equation.push(line);
    else if (originLine.test(line)) throw new Error('Unexpected origin note after equation ' + count);
    else if (guideLine.test(line)) {
      if (guide) throw new Error('Duplicate equation assessment');
      guide = line.match(guideLine);
    } else if (guide && line.trim()) throw new Error('Expected equation after assessment');
    else if (line.startsWith('## ') || line.startsWith('### ')) {
      const subtopic = line.startsWith('### ');
      if (subtopic && !analysis) throw new Error('Unexpected research topic outside analysis section');
      const heading = line.slice(subtopic ? 4 : 3);
      const id = slug(heading);
      const number = subtopic ? sectionCount + '.' + (++topic) : ++sectionCount;
      const title = '<span class="maths-index">' + number + '</span>' + escape(shortHeadings[heading] ?? heading);
      contents.push('<li><a href="#' + id + '">' + title + '</a></li>');
      if (subtopic) {
        html += '<h3 id="' + id + '">' + title + '</h3>\n';
      } else {
        if (sectionCount > 1) html += '</section>\n';
        analysis = line === analysisHeading;
        html += '<section class="report-section' + (analysis ? ' maths-analysis' : '') + '" aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2>\n';
      }
    }
  }
  if (guide) throw new Error('Unused equation assessment');
  if (rowTag) throw new Error('Missing source or derivation for equation ' + count);
  if (equation !== null) throw new Error('Unclosed equation');
  if (count !== equationIds.size) throw new Error('Check web captions against the numbered equations');
  return '<nav class="maths-contents" aria-label="Mathematical reference">' +
    '<details><summary>Contents</summary><ol>' + contents.join('') + '</ol></details></nav>\n' +
    html + '</section>\n';
}
