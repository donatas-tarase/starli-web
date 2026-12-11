// Regenerate from the Wix app checkout, using its installed React and esbuild.
// node assets/box-demo/build-widget.mjs "/path/to/create-your-own-bundle"
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const appCheckout = process.argv[2];
if (!appCheckout) throw new Error('Pass the path to the Create Your Own Box app checkout.');

const appRoot = resolve(appCheckout);
const fromApp = createRequire(resolve(appRoot, 'package.json'));
const directory = fileURLToPath(new URL('.', import.meta.url));
const { build } = fromApp('esbuild');

await build({
  entryPoints: [resolve(directory, 'widget.tsx')],
  outfile: resolve(directory, 'widget.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  legalComments: 'eof',
  alias: {
    '@box-app': resolve(appRoot, 'src/bundles'),
    react: fromApp.resolve('react'),
    'react-dom/client': fromApp.resolve('react-dom/client'),
  },
  define: { 'process.env.NODE_ENV': '"production"' },
});
