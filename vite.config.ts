import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLE_FILE === 'true';

export default defineConfig({
  base: './',
  plugins: isSingleFile ? [react(), viteSingleFile()] : [react()],
});
