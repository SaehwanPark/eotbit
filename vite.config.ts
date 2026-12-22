import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: { entry: 'src/domain/index.ts', formats: ['es'], fileName: 'domain' },
  },
});
