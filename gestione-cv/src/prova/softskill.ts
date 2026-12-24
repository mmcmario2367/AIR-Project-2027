/* Lista provvisoria: sarà sostituita dal file delle soft skill validate. */
import type { VoceLista } from '../gestione-cv/tipi';
const v = (nome: string, ...alias: string[]): VoceLista => ({ nome, ...(alias.length && { alias }) });
export const SOFT_PROVVISORIE: VoceLista[] = [
  v('Adattabilità', 'flessibilità', 'adaptability'), v('Ascolto attivo'), v('Autonomia'), v('Capacità di analisi', 'capacità analitiche', 'analytical skills'), v('Capacità di sintesi'),
  v('Comunicazione efficace', 'capacità comunicative', 'communication skills'), v('Creatività', 'creativity'), v('Gestione dei conflitti'), v('Gestione del tempo', 'time management'),
  v('Gestione dello stress', 'lavorare sotto pressione'), v('Iniziativa', 'spirito di iniziativa', 'proattività'), v('Lavoro di squadra', 'lavoro in team', 'lavorare in gruppo', 'team working', 'teamwork'),
  v('Leadership'), v('Negoziazione'), v('Orientamento al cliente'), v('Orientamento al risultato'), v('Organizzazione del lavoro', 'capacità organizzative'), v('Pensiero critico'),
  v('Precisione', 'attenzione ai dettagli'), v('Presa di decisioni', 'decision making'), v('Problem solving', 'risoluzione dei problemi')
];
