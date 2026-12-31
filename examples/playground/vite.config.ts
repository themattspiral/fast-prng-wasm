import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// the app is deployed to GitHub Pages under the project path
// https://themattspiral.github.io/fast-prng-wasm/, so asset URLs need to resolve
// under that path. (With a custom domain, this would be '/' instead)
export default defineConfig({
  base: '/fast-prng-wasm/',
  plugins: [react()],
});
