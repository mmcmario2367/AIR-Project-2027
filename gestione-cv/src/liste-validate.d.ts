/* Le liste usate nella prova: vite.config.ts decide quale file leggere. */
declare module 'liste-validate' {
  const liste: import('./gestione-cv').Liste;
  export default liste;
}
