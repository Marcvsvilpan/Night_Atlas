export const webFiles = [
  'index.html', 'research.html', 'benchmarks.json'
];

export function sourceFile(file) {
  return webFiles.includes(file) ? 'web/' + file : file;
}

// A query on the entry module does not propagate to imports or worker URLs.
export function versionAssets(file, source, version) {
  if (file.endsWith('.html')) {
    return source.replace(/\b(?:href|src)="(?:js|web)\/[^"]+\.(?:js|css)"/g,
      url => url.slice(0, -1) + '?v=' + version + '"');
  }
  if (!file.endsWith('.js') || file.startsWith('js/vendor/')) return source;
  return source.replace(/(['"])((?:\.{1,2}|js)\/[\w./-]+\.js)\1/g,
    (_, quote, url) => quote + url + '?v=' + version + quote);
}
