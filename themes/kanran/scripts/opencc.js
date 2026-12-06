const { createReadStream } = require('node:fs');
const { dirname, resolve } = require('node:path');

hexo.extend.generator.register('kanran-opencc', () => {
  const browserBundle = require.resolve('opencc-js');
  const packageRoot = resolve(dirname(browserBundle), '../..');
  const files = [
    ['opencc.js', browserBundle],
    ['LICENSE', resolve(packageRoot, 'LICENSE')],
    ['THIRD_PARTY_LICENSES.md', resolve(packageRoot, 'THIRD_PARTY_LICENSES.md')],
    ['LICENSES/Apache-2.0.txt', resolve(packageRoot, 'LICENSES/Apache-2.0.txt')]
  ];
  return files.map(([name, file]) => ({
    path: 'kanran/vendor/' + name,
    data: () => createReadStream(file)
  }));
});
