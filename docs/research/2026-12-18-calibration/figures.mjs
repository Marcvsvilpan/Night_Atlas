import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file=f=>new URL(f,import.meta.url);
const r=JSON.parse(readFileSync(file('results.json')));
const emit=(name,s)=>{
  if(process.argv.includes('--write')) writeFileSync(file(name),s);
  else assert.equal(readFileSync(file(name),'utf8'),s);
};
const f=x=>x.toFixed(1);
const a=String.raw;
let plot=a`\begin{tikzpicture}[x=1.05cm,y=.068cm,font=\sffamily\small]
`;
for(let y=10;y<=70;y+=10) plot+=a`\draw[gridline] (0,${y})--(12.4,${y}); \node[left,ink] at (0,${y}) {${y}};
`;
for(const {k} of r.budgets) plot+=a`\node[ink] at (${k},0) {${k}};
`;
for(const [list,color,style] of [[r.budgets,'rust','dashed'],[r.fixedNine,'sea','solid']]){
  plot+=a`\draw[${color},line width=1.4pt,${style}] `+list.map(x=>'('+x.k+','+x.even+')').join('--')+';\n';
  for(const {k,even:y} of list){
    plot+=a`\fill[${color}] (${k},${y}) circle (2.6pt);
`;
    if([4,6,12].includes(k)) plot+=a`\node[${color},${color==='sea'?'below':'above'},fill=white,inner sep=1.3pt] at (${k},${y+(color==='sea'?-2:2)}) {\bfseries ${f(y)}};
`;
  }
}
plot+=a`\node[anchor=west,rust] at (7.5,65) {\bfseries 5 m calibration (dashed)};
\node[anchor=west,sea] at (7.5,56) {\bfseries 9 m calibration (solid)};
\node[ink] at (6,-7) {Number of equally spaced readings};
\end{tikzpicture}
`;
emit('budget.tex',plot);
const rows=r.radius.folds.filter(x=>x.k===4).sort((a,b)=>a.heldOut-b.heldOut);
let block=a`\begin{tikzpicture}[x=.135cm,y=.475cm,font=\sffamily\small]
`;
for(let v=0;v<=80;v+=10) block+=a`\draw[gridline] (${v},.5)--(${v},12.5); \node[ink] at (${v},0) {${v}};
`;
for(const [i,t] of rows.entries()){
  const y=12-i;
  block+=a`\node[left,ink] at (-1,${y}) {${t.block}};
\draw[gray,line width=1pt] (${t.heldOut},${y})--(${t.base},${y});
\fill[sea] (${t.heldOut},${y}) circle (2.6pt);
\draw[rust,fill=white,line width=1pt] (${t.base},${y}) circle (2.5pt);
\node[left,sea] at (${t.heldOut-1},${y}) {${f(t.heldOut)}};
\node[right,rust] at (${t.base+1},${y}) {${f(t.base)}};
`;
}
emit('blocks.tex',block+'\\end{tikzpicture}\n');
