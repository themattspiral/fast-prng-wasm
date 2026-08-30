import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is deployed to GitHub Pages under the project path
// https://themattspiral.github.io/fast-prng-wasm/, so every asset URL must
// resolve beneath that subpath. A custom domain would later change this to '/'.
export default defineConfig({
  base: '/fast-prng-wasm/',
  plugins: [react()],
});
