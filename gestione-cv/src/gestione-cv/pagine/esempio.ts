import type { DocumentoCv } from '../tipi';

/** CV inventato, per mostrare un modello e controllare i segnaposto. */
export const CV_ESEMPIO: DocumentoCv = {
  nome: 'Mario Rossi', ruolo: 'Developer Sr', email: 'mario.rossi@example.com', sintesi: 'Sviluppo servizi web e accompagno il gruppo dall’analisi al rilascio.',
  tecniche: [{ id: '1', voce: 'Java', livello: 'Esperto' }, { id: '2', voce: 'SQL', livello: 'Avanzato' }, { id: '3', voce: 'Docker', livello: 'Intermedio' }],
  soft: [{ id: '1', voce: 'Problem solving' }, { id: '2', voce: 'Lavoro di squadra' }],
  lingue: [{ id: '1', voce: 'Italiano', livello: 'C2 - Madrelingua' }, { id: '2', voce: 'Inglese', livello: 'B2' }],
  certificazioni: [{ id: '1', voce: 'Professional Scrum Master I', ente: 'Scrum.org', conseguita: '2024-05', scadenza: '' }],
  esperienze: [{ id: '1', voce: 'Developer Sr', azienda: 'Azienda di prova Alfa', settore: 'Utility', cliente: '', dal: '2021-03', al: '', descrizione: 'Sviluppo di servizi e definizione delle prove automatiche.' }, { id: '2', voce: 'Developer', azienda: 'Società di prova Beta', settore: 'Media', cliente: '', dal: '2016-09', al: '2021-02', descrizione: 'Sviluppo di applicazioni web.' }],
  istruzione: [{ id: '1', voce: 'Informatica', livello: 'Secondo Ciclo (Laurea Magistrale)', istituto: 'Università di Esempio', anno: '2016' }]
};
