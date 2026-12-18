import { readFileSync } from 'node:fs';
const rendered = JSON.parse(readFileSync(new URL('../../docs/maths/equations-mathml.json', import.meta.url), 'utf8')).equations;
// Static MathML: no CDN, client-side compiler, fonts or JavaScript required.
function renderEquation(source) {
  if (!rendered[source]) throw new Error('Equation changed: regenerate MathML with npm run maths:render');
  return rendered[source];
}
export function referenceHtml(reference) {
  const escape = s => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const slug = s => 'maths-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  const headings = [...reference.matchAll(/^## (.+)$/gm)].map(m => m[1]);
  let html = '';
  html += '<nav class="maths-contents" aria-label="Mathematical reference contents"><ol>' + headings.map((h, i) => '<li><a href="#' + slug(h) + '"><span class="maths-index">' + (i + 1) + '</span>' + escape(h) + '</a></li>').join('') + '</ol></nav>\n';
  const notes = [];
  let heading = 'General', equation = null, section = false, count = 0, sectionCount = 0;
  for (const line of reference.split('\n')) {
    if (line === '$$') {
      if (equation === null) equation = [];
      else {
        const source = equation.join('\n');
        html += '<div class="maths-equation-row" id="equation-' + (count + 1) + '"><div class="method-equation" tabindex="0" role="region" aria-label="Equation ' + (++count) + '">' + renderEquation(source) + '</div><a class="equation-index" href="#equation-' + count + '" aria-label="Equation ' + count + '"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mo>(</mo><mn>' + count + '</mn><mo>)</mo></mrow><annotation encoding="application/x-tex">(' + count + ')</annotation></semantics></math></a></div>\n';
        equation = null;
      }
    } else if (equation !== null) equation.push(line);
    else if (line.startsWith('## ')) {
      if (section) html += '</section>\n';
      heading = line.slice(3);
      html += '<section class="report-section" aria-labelledby="' + slug(heading) + '"><h2 id="' + slug(heading) + '">' + '<span class="maths-index">' + (++sectionCount) + '</span>' + escape(heading) + ' <a class="maths-note-link" href="#maths-note-' + sectionCount + '" aria-label="Notes for ' + escape(heading) + '">(*)</a></h2>\n';
      section = true;
    } else if (/^Sources?: /.test(line)) {
      // Implementation provenance stays in the maintained reference, not the page.
    } else if (line && !line.startsWith('# ') && !line.startsWith('Canonical source:')) notes.push({ heading, sectionCount, text: line });
  }
  if (equation !== null) throw new Error('Unclosed equation');
  if (section) html += '</section>\n';
  html += '<section class="maths-notes" aria-labelledby="maths-notes-title"><h2 id="maths-notes-title">Notes</h2>\n';
  const noteCounts = new Map();
  for (const note of notes) {
    const occurrence = (noteCounts.get(note.sectionCount) ?? 0) + 1;
    noteCounts.set(note.sectionCount, occurrence);
    const noteId = 'maths-note-' + note.sectionCount + (occurrence > 1 ? '-' + occurrence : '');
    html += '<p id="' + noteId + '"><span class="maths-note-marker">(*)</span> <a href="#' + (note.sectionCount ? slug(note.heading) : 'methods-title') + '">' + (note.sectionCount || 'General') + '</a> ' + escape(note.text) + '</p>\n';
  }
  html += '</section>\n';
  return html;
}

