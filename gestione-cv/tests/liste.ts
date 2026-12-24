/* Liste ridotte e inventate per i test. */
import type { Liste, VoceLista } from '../src/gestione-cv/tipi';

const v = (nome: string, gruppi?: string[], alias?: string[]): VoceLista => ({ nome, gruppi, alias });
export const MAG = 'Secondo Ciclo (Laurea Magistrale)', TRI = 'Primo Ciclo (Laurea Triennale)', DIP = 'Scuola secondaria (di secondo grado)';
export const liste: Liste = {
  tecniche: ['Java', 'JavaScript', 'Spring Boot', 'SQL', 'Go', 'R', 'react.js', 'Docker', 'Monitoring', 'Microsoft C#', 'Node.js'].map(n => v(n)),
  soft: [v('Lavoro di squadra', undefined, ['team working']), v('Problem solving')],
  lingue: ['Inglese', 'Francese', 'Italiano', 'Tedesco'].map(n => v(n)),
  certificazioni: [v('AWS Certified Solutions Architect - Associate', ['AWS']), v('Professional Scrum Master I', ['Scrum.org'], ['PSM I certificazione']), v('Professional Scrum Master II', ['Scrum.org'])],
  ruoli: ['Developer', 'Developer Sr', 'Developer Jr', 'Functional Analyst', 'Project Manager'].map(n => v(n)),
  settori: [v('Utility')], clienti: [v('Cliente Prova', ['Utility'])],
  istruzione: [v('Informatica', [MAG, TRI]), v('Ingegneria Informatica', [MAG, TRI]), v('Liceo scientifico', [DIP])],
  livelliLingua: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2 - Madrelingua'], livelliIstruzione: [TRI, MAG, DIP, 'Terzo Ciclo (Master)', 'Terzo Ciclo (Dottorato)']
};
