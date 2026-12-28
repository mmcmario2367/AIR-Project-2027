import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Indirizzi relativi: il sito funziona anche in una sottocartella del server.
  base: './',
  // In sviluppo le richieste passano dal server avviato con «npm start».
  server: { proxy: { '/api': 'http://127.0.0.1:8788', '/login': 'http://127.0.0.1:8788', '/logout': 'http://127.0.0.1:8788' } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] }
});
