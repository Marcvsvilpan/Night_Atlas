// These files live together in web/ but are published at the site root.
export const webFiles = [
  'index.html', 'styles.css', 'research.html',
  'observations.html', 'defense.html'
];

export function sourceFile(file) {
  return webFiles.includes(file) ? 'web/' + file : file;
}
