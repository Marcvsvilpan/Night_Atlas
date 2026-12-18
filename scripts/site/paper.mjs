import { readFileSync } from 'node:fs';
const equations = JSON.parse(readFileSync(new URL('paper-math.json', import.meta.url), 'utf8'));

export const study = 'docs/research/2026-12-15-directional-calibration';
const pdf = 'output/pdf/Night-Atlas-Directional-Calibration.pdf';
const archive = 'output/Night-Atlas-Paper-and-Analysis.zip';
const figures = ['direction-switch.png', 'orientation-sweep.png'];
export const calibration = 'docs/research/2026-12-18-calibration';
export const calibrationArchive = 'output/Night-Atlas-Calibration-Study.zip';
export const paperFiles = [pdf, archive, ...figures.map(name => study + '/' + name),
  calibration + '/paper.pdf', calibrationArchive];
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function captionText(label) {
  return label.replace(/^(Table|Figure) (\d+)\. +/, '<strong>$1 $2.</strong> ');
}

function table(block, caption) {
  const [header, , ...rows] = block.split('\n').map(line => line.slice(1, -1).split('|').map(s => escape(s.trim())));
  const head = header.map(s => '<th scope="col">' + s + '</th>').join('');
  const body = rows.map(([first, ...cells]) => {
    if (cells.length !== header.length - 1) throw new Error('Uneven table in ' + caption);
    return `<tr><th scope="row">${first}</th>${cells.map(s => '<td>' + s + '</td>').join('')}</tr>`;
  }).join('\n');
  const id = 'table-' + caption.match(/^Table (\d+)/)[1];
  return `<div class="paper-table">
    <p class="table-caption" id="${id}">${captionText(caption)}</p>
    <div class="research-table" role="region" aria-labelledby="${id}" tabindex="0">
      <table aria-labelledby="${id}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
    </div>
  </div>`;
}

export function renderPaper(source) {
  const [heading, author, ...blocks] = source.trim().split(/\n\n+/);
  const title = escape(heading.replace(/^# /, ''));
  const [name, place, date] = escape(author).split(/\s*•\s*/);
  const content = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (/^#{2,3} /.test(block)) {
      const label = escape(block.replace(/^#+ /, ''));
      const tag = /^\d+\.\d+/.test(label) ? 'h3' : 'h2';
      if (label === 'Abstract') {
        const abstract = escape(blocks[++i]);
        const keywords = escape(blocks[++i].slice(1, -1).replace(/^Keywords\s+/, ''));
        content.push(`<section class="paper-abstract" aria-labelledby="abstract">
    <h2 id="abstract">Abstract</h2>
    <p>${abstract}</p>
    <p class="keywords"><em>Keywords</em> ${keywords}</p>
  </section>`);
      } else {
        const section = label.replace(/^(\d+(?:\.\d+)?) +/, '<span class="section-number">$1</span> ');
        content.push(`<${tag}>${section}</${tag}>`);
      }
    } else if (block.startsWith('**Table ')) {
      content.push(table(blocks[++i], escape(block.slice(2, -2))));
    } else if (block.startsWith('![')) {
      const [, alt, name] = block.match(/^!\[(.+)\]\((.+)\)$/);
      if (!figures.includes(name)) throw new Error('Missing public figure ' + name);
      const caption = escape(blocks[++i].slice(2, -2));
      content.push(`<figure><img src="${study}/${name}" alt="${escape(alt)}"><figcaption>${captionText(caption)}</figcaption></figure>`);
    } else if (block.startsWith('> ')) {
      const math = equations[block];
      if (!math) throw new Error('Review the formula and rerun scripts/site/render-paper-math.mjs');
      const number = block.match(/\((\d+)\)$/)[1];
      content.push(`<div class="paper-formula" id="eq-${number}" role="group" aria-label="Equation ${number}">
    <div class="formula-expression">${math.join('')}</div>
    <a href="#eq-${number}" aria-label="Equation ${number}">(${number})</a>
  </div>`);
    } else if (block.startsWith('*') && block.endsWith('*')) {
      content.push(`<p class="research-table-note"><em>${escape(block.slice(1, -1))}</em></p>`);
    } else {
      const text = escape(block).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '$1');
      const ref = text.match(/^\[(\d+)\] (.*)$/);
      if (ref) {
        content.push(`<p class="paper-reference" id="ref-${ref[1]}"><span>[${ref[1]}]</span> ${ref[2]}</p>`);
      } else {
        const linked = text.replace(/\[(\d+)\]/g, '<a href="#ref-$1">[$1]</a>')
          .replace(/Equation (\d+)/g, '<a href="#eq-$1">Equation $1</a>');
        content.push('<p class="paper-prose">' + linked + '</p>');
      }
    }
  }
  return { title, html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} — Night Atlas</title>
  <meta name="author" content="Mark Vilpan">
  <meta name="description" content="A study of two Moscow field records and 144 perpendicular path pairs from one streetlight’s published photometry.">
  <link rel="stylesheet" href="styles.css">
  <link rel="stylesheet" href="paper.css">
</head>
<body class="research-document">
<main class="container-narrow research-paper paper-reader">
  <nav aria-label="Night Atlas">
    <a href="research.html" class="journal-name">Night Atlas Research</a>
  </nav>
  <header class="research-header">
    <h1>${title}</h1>
    <p class="paper-author">${name}</p>
    <p class="paper-date">${place} <span>·</span> <time datetime="2026-12-16">${date}</time></p>
  </header>
  ${content.join('\n  ')}
  <footer>
    <a href="index.html">Open planner</a>
  </footer>
</main>
</body>
</html>
` };
}
