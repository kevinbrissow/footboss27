import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Caminhos relativos: o mesmo build roda no navegador e empacotado no Electron.
  base: './',
});
