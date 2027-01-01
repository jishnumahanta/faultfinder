import { defineConfig, type Plugin } from 'vite';
import { home } from './src/home.ts';

// `aws amplifygen3 local run` and every deployment set these. Both are safe in a browser.
const url = process.env.AMPLIFY_BACKEND_URL ?? '';
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '';

/** Amplify has no headers setting, so the built page carries its own content policy. */
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ${url && new URL(url).origin}; object-src 'none'; base-uri 'none'; form-action 'self'`,
    },
  }],
};

/** Writes the front page into index.html, so it can be read before the script runs or without it. */
const frontPage: Plugin = {
  name: 'front-page',
  transformIndexHtml: (page) => page.replace('<!--front page-->', () => home({}).text),
};

export default defineConfig({
  plugins: [contentPolicy, frontPage],
  // The content policy blocks data: addresses for fonts, so every file stays a file.
  build: { assetsInlineLimit: 0 },
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(url),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(key),
  },
});
