import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and vendor into dist/ so relative URLs resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const srcVendor = path.resolve(__dirname, 'vendor');
          const distVendor = path.resolve(distDir, 'vendor');
          if (fs.existsSync(distDir) && fs.existsSync(srcVendor)) {
            fs.cpSync(srcVendor, distVendor, {recursive: true, force: true});
          }
          const srcCompiledAssets = path.resolve(__dirname, 'assets');
          const distCompiledAssets = path.resolve(distDir, 'assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcCompiledAssets)) {
            fs.cpSync(srcCompiledAssets, distCompiledAssets, {recursive: true, force: true});
          }
          const srcNojekyll = path.resolve(__dirname, '.nojekyll');
          const distNojekyll = path.resolve(distDir, '.nojekyll');
          if (fs.existsSync(distDir) && fs.existsSync(srcNojekyll)) {
            fs.copyFileSync(srcNojekyll, distNojekyll);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
