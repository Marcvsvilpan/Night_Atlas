export const webFiles = [
  'index.html', 'styles.css', 'research.html',
  'paper.html', 'paper.css', 'benchmarks.json'
];

export function sourceFile(file) {
  return webFiles.includes(file) ? 'web/' + file : file;
}
