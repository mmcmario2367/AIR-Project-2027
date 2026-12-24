import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const dati = (nome: string) => fileURLToPath(new URL(`./dati/${nome}`, import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Indirizzi relativi: il sito funziona anche in una sottocartella del server.
  base: './',
  // In sviluppo le richieste a Claude passano dal server avviato con «npm start».
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  // liste.json contiene i nomi reali dei clienti: se manca, o con «npm run build:server», si usano clienti inventati.
  resolve: { alias: { 'liste-validate': mode !== 'server' && existsSync(dati('liste.json')) ? dati('liste.json') : dati('liste-prova.json') } },
  // «npm run anteprima»: tutto in un solo file JavaScript, che strumenti/unico-file.mjs inserisce nella pagina.
  build: mode === 'anteprima' ? { outDir: 'node_modules/.anteprima', emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 1e5, rollupOptions: { output: { inlineDynamicImports: true } } } : {},
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] }
}));
