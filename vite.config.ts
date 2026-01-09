import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync } from 'fs';

// ビルド後にファイルをコピーするプラグイン
function copyFilesPlugin() {
  return {
    name: 'copy-files',
    closeBundle() {
      // distディレクトリが存在することを確認
      if (!existsSync('dist')) {
        mkdirSync('dist', { recursive: true });
      }

      // manifest.jsonをコピー
      copyFileSync('manifest.json', 'dist/manifest.json');

      // options/options.htmlをコピー
      if (!existsSync('dist/options')) {
        mkdirSync('dist/options', { recursive: true });
      }
      copyFileSync('options/options.html', 'dist/options/options.html');

      // iconsディレクトリが存在する場合はコピー
      if (existsSync('icons')) {
        if (!existsSync('dist/icons')) {
          mkdirSync('dist/icons', { recursive: true });
        }
        ['icon16.png', 'icon48.png', 'icon128.png'].forEach(icon => {
          if (existsSync(`icons/${icon}`)) {
            copyFileSync(`icons/${icon}`, `dist/icons/${icon}`);
          }
        });
      }
    },
  };
}

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        contentScript: resolve(__dirname, 'src/contentScript.ts'),
        background: resolve(__dirname, 'src/background.ts'),
        options: resolve(__dirname, 'options/options.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          // options.js は options/ ディレクトリ内に出力
          if (chunkInfo.name === 'options') {
            return 'options/[name].js';
          }
          return '[name].js';
        },
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
    target: 'esnext',
    minify: false,
  },
  plugins: [copyFilesPlugin()],
  test: {
    globals: true,
    environment: 'jsdom',
  },
});
