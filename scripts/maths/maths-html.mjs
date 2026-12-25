import { readFileSync } from 'node:fs';
const rendered = JSON.parse(readFileSync(new URL('../../docs/maths/equations-mathml.json', import.meta.url), 'utf8')).equations;
function renderEquation(source) {
  if (!rendered[source]) throw new Error('Equation changed: regenerate MathML with npm run maths:render');
  return rendered[source];
}
export const analysisHeading = '## Research analysis models';

export function citedProse(text, escape, link) {
  let result = '', offset = 0;
  for (const match of text.matchAll(/\[([^\]]+)\]\((https:\/\/[a-zA-Z0-9./_?=-]+)\)/g)) {
    result += escape(text.slice(offset, match.index)) + link(escape(match[1]), match[2]);
    offset = match.index + match[0].length;
  }
  return result + escape(text.slice(offset));
}
export const guideLine = /^\*\*(Core|Model|Detail|Legacy) \((\d+)\)\*\* (.+)$/;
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
  'Automatic research stellar limit': 'Modelled stellar limit',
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
  1: 'Lamp output at 555 nm',
  2: 'Upward and downward intensity',
  3: 'Direct illuminance',
  4: 'Default beam profile',
  5: 'Prediction from one reading',
  6: 'Calibrated luminous flux',
  7: 'Earth-centred coordinates',
  8: 'Local east, north and up',
  9: 'Map projection',
  10: 'Footprint area',
  11: 'Nearest point on a segment',
  12: 'Sightline direction',
  13: 'Ray intersections',
  14: 'Wall boundaries',
  15: 'Skyline clearance',
  16: 'Coordinates at observing date',
  17: 'Moon separation',
  18: 'Air mass and transmission',
  19: 'Darkness and transmission thresholds',
  20: 'Moon criteria and planning score',
  21: 'Scattering phase functions',
  22: 'Atmospheric coefficients',
  23: 'Scattered radiance',
  24: 'Integration limits',
  25: 'Logarithmic sampling',
  26: 'Quadrature weights',
  27: 'Surface grid',
  28: 'Intercepted and reflected power',
  29: 'Diffuse intensity',
  30: 'Power balance',
  31: 'Spectral normalization',
  32: 'Illuminance at the receiver',
  33: 'Total sky background',
  34: 'Preview radius',
  35: 'Blocked light',
  36: 'Mean direct illuminance',
  37: 'Shadow area',
  38: 'Mean reflected illuminance',
  39: 'Wall sample heights',
  40: 'Diffuse directions',
  41: 'Reflected flux and sky exposure',
  42: 'Magnification and exit pupil',
  43: 'Signal and noise variance',
  44: 'Signal-to-noise ratio and detection limit',
  45: 'Exposure and limiting magnitude',
  46: 'Unfavourable',
  47: 'Borderline',
  48: 'Favourable',
  49: 'Change from baseline',
  50: 'Minutes since noon UTC',
  51: 'Instrument field of view',
  52: 'Paired exposures',
  53: 'Uncertainty of a difference',
  54: 'Paired prediction errors',
  55: 'Legacy extinction correction',
  56: 'Legacy sky brightness',
  57: 'Legacy stellar limit',
  58: 'Mean surface brightness',
  59: 'Numerical convergence',
  60: 'Limit from a reference star',
  61: 'Effective aperture and gain',
  62: 'Sky brightness ratio',
  63: 'Estimated limiting magnitude',
  64: 'Visibility margin',
  65: 'Random input draws',
  66: 'Sample percentiles',
  67: 'Median, spread and 95% interval',
  68: 'Sensitivity indices',
  69: 'Variance estimates',
  70: 'Directional intensity',
  71: 'Integrated luminous flux',
  72: 'Spectral intensity',
  73: 'Photopic and scotopic illuminance',
  74: 'Detected electrons',
  75: 'Extinction by altitude',
  76: 'Wavelength scaling',
  77: 'Optical depth and transmission',
  78: 'Skyline angle',
  79: 'Transmission through vegetation',
  80: 'Radiative transfer',
  81: 'Surface radiosity',
  82: 'View factor reciprocity',
  83: 'Equal solid angles',
  84: 'Mean radiance and horizontal irradiance',
  85: 'Bias and mean absolute error',
  86: 'RMSE and residual uncertainty',
  87: 'Interval coverage',
  88: 'Lamp strength estimation',
  89: 'Minimum sky radiance',
  90: 'Constraint violations',
  91: 'Numerical tolerances',
  92: 'Lunar phase and illumination',
  93: 'Scattered moonlight',
  94: 'Sky brightness with moonlight'
};

export function referenceHtml(reference) {
  const escape = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const slug = s => 'maths-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  const contents = [];
  let html = '', analysis = false, topic = 0, sectionCount = 0, count = 0;
  let guide, equation = null;
  for (const line of reference.split('\n')) {
    if (line === '$$') {
      if (equation === null) equation = [];
      else {
        const source = equation.join('\n');
        if (!guide) throw new Error('Missing assessment for equation ' + (count + 1));
        const [, tier, number] = guide;
        if (number !== String(++count)) throw new Error('Out of order equation assessment ' + number);
        if (!captions[count]) throw new Error('Missing web caption for equation ' + number);
        const folded = tier === 'Detail' || tier === 'Legacy';
        const tag = folded ? 'details' : 'div';
        const caption = folded ? 'summary' : 'p';
        const id = 'equation-' + number;
        html += '<' + tag + ' class="maths-equation-row" id="' + id + '">' +
          '<' + caption + ' class="maths-guide"><a class="equation-index" href="#' + id + '" aria-label="Link to equation ' + number + '">(' + number + ')</a> ' +
          escape(captions[count]) + '</' + caption + '>' +
          '<div class="method-equation" tabindex="0" role="region" aria-label="Equation ' + number + '">' + renderEquation(source) + '</div></' + tag + '>\n';
        guide = null;
        equation = null;
      }
    } else if (equation !== null) equation.push(line);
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
  if (equation !== null) throw new Error('Unclosed equation');
  if (count !== Object.keys(captions).length) throw new Error('Check web captions against the numbered equations');
  return '<nav class="maths-contents" aria-label="Mathematical reference">' +
    '<details><summary>Contents</summary><ol>' + contents.join('') + '</ol></details></nav>\n' +
    html + '</section>\n';
}
