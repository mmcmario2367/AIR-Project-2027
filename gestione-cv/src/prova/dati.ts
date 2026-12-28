/* Persone inventate: nessuna corrisponde a un dipendente reale. Le esperienze non riportano clienti. */
import type { Convalida, DatiArchivio, Liste, Persona, Profilo, Richiesta, Rinnovo } from '../gestione-cv/tipi';

const posta = (nome: string) => `${nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '').replace(/ /g, '.')}@example.com`;
/** Organigramma di esempio nei quattro livelli: area, direzione, divisione, unit. I nomi veri vanno presi dall'organigramma aziendale. */
const persona = (nome: string, responsabile: string | null, org: string, altro: Partial<Persona> = {}): Persona => ({ nome, email: posta(nome), responsabile: responsabile && posta(responsabile), org: org.split(' / ').filter(Boolean), ...altro });

export const PERSONE: Persona[] = [
  persona('Elena Marchetti', null, 'Direzione generale', { visibilita: 'completa' }),
  persona('Mario Rossi', 'Elena Marchetti', 'Delivery'),
  persona('Giulia Bianchi', 'Mario Rossi', 'Delivery / Sviluppo software / Applicazioni enterprise'),
  persona('Luca Ferri', 'Giulia Bianchi', 'Delivery / Sviluppo software / Applicazioni enterprise / Unit Java'),
  persona('Sara Conti', 'Giulia Bianchi', 'Delivery / Sviluppo software / Applicazioni enterprise / Unit Analisi'),
  persona('Davide Greco', 'Luca Ferri', 'Delivery / Sviluppo software / Applicazioni enterprise / Unit Java'),
  persona('Marta Villa', 'Luca Ferri', 'Delivery / Sviluppo software / Applicazioni enterprise / Unit Front end'),
  persona('Paolo Neri', 'Mario Rossi', 'Delivery / Esercizio / Infrastrutture'),
  persona('Chiara Fontana', 'Paolo Neri', 'Delivery / Esercizio / Infrastrutture / Unit Cloud'),
  persona('Andrea Sala', 'Paolo Neri', 'Delivery / Esercizio / Infrastrutture / Unit Sistemi'),
  persona('Francesca Riva', 'Elena Marchetti', 'Innovazione / Dati e intelligenza artificiale', { visibilita: 'completa' }),
  persona('Tommaso Gatti', 'Francesca Riva', 'Innovazione / Dati e intelligenza artificiale / Data science / Unit Modelli'),
  persona('Irene Costa', 'Francesca Riva', 'Innovazione / Dati e intelligenza artificiale / Data platform / Unit Integrazione dati'),
  persona('Nicola Serra', 'Elena Marchetti', 'Innovazione / Digital experience'),
  persona('Alice Moro', 'Nicola Serra', 'Innovazione / Digital experience / Design / Unit UX e UI'),
  persona('Valentina Longo', 'Elena Marchetti', 'Corporate / Risorse umane', { hr: true }),
  persona('Stefano Barbieri', 'Valentina Longo', 'Corporate / Risorse umane / Amministrazione del personale', { hr: true })
];

const MAG = 'Secondo Ciclo (Laurea Magistrale)', TRI = 'Primo Ciclo (Laurea Triennale)', DIP = 'Scuola secondaria (di secondo grado)', MAS = 'Terzo Ciclo (Master)';
const LIV: Record<string, string> = { b: 'Base', i: 'Intermedio', a: 'Avanzato', e: 'Esperto' };
let n = 0;
const id = () => `p${n++}`;

interface Bozza {
  ruolo: string; sintesi?: string; aggiornato: string;
  /** «Java:a, SQL:i» */
  tecniche?: string; soft?: string; lingue?: string;
  cert?: [nome: string, conseguita: string, scadenza?: string][];
  esp?: [ruolo: string, azienda: string, settore: string, dal: string, al: string, descrizione: string][];
  studi?: [titolo: string, livello: string, istituto: string, anno: string][];
}
const coppie = (s = '') => s.split(', ').filter(Boolean).map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i), x.slice(i + 1)]; });
const lingua = (l: string) => (l === 'M' ? 'C2 - Madrelingua' : l);

const BOZZE: Record<string, Bozza> = {
  'Elena Marchetti': { ruolo: 'Managing Director', aggiornato: '2026-10-05', lingue: 'Italiano:M, Inglese:C1, Francese:B1', soft: 'Leadership, Presa di decisioni, Negoziazione', studi: [['Ingegneria Gestionale', MAG, 'Università di Esempio', '1998']], esp: [['Managing Director', 'Azienda di prova Alfa', 'Direzionale', '2015-01', '', 'Direzione generale e sviluppo delle aree operative.']] },
  'Mario Rossi': { ruolo: 'Delivery Manager', aggiornato: '2026-11-18', sintesi: 'Coordino gruppi di sviluppo e di esercizio, con attenzione a tempi, qualità e crescita delle persone.', tecniche: 'Scrum:e, Jira:a, Confluence:a, Java:i, Kanban:a', soft: 'Leadership, Organizzazione del lavoro, Orientamento al cliente', lingue: 'Italiano:M, Inglese:C1', cert: [['Professional Scrum Master II', '2024-03'], ['ITIL Foundation', '2019-06']], esp: [['Delivery Manager', 'Azienda di prova Alfa', 'Banking & Insurance', '2020-02', '', 'Responsabile di quattro gruppi e della consegna dei progetti.\nPianificazione, controllo dei costi e rapporto con i referenti.'], ['Project Manager', 'Società di prova Beta', 'Telco', '2014-05', '2020-01', 'Gestione di progetti di integrazione tra sistemi.']], studi: [['Informatica', MAG, 'Università di Esempio', '2009']] },
  'Giulia Bianchi': { ruolo: 'Team Leader', aggiornato: '2026-12-02', sintesi: 'Guido un gruppo di sviluppo su servizi web e integrazioni.', tecniche: 'Java:e, Spring Boot:e, SQL:a, Docker:a, Kubernetes:i, Git:a, Jenkins:a', soft: 'Lavoro di squadra, Problem solving, Leadership', lingue: 'Italiano:M, Inglese:B2, Spagnolo:B1', cert: [['Oracle Certified Associate Java SE 8 Programmer', '2017-10'], ['AWS Certified Solutions Architect - Associate', '2024-02', '2027-02'], ['Microsoft Certified: Azure Administrator Associate', '2025-11', '2026-11']], esp: [['Team Leader', 'Azienda di prova Alfa', 'Banking & Insurance', '2021-09', '', 'Guida di sei persone e revisione delle scelte tecniche.'], ['Developer Sr', 'Azienda di prova Alfa', 'Retail & Wholesale', '2016-03', '2021-08', 'Sviluppo di servizi per ordini e magazzino.']], studi: [['Ingegneria Informatica', MAG, 'Politecnico di Esempio', '2015']] },
  'Luca Ferri': { ruolo: 'Developer Sr', aggiornato: '2026-11-27', sintesi: 'Sviluppo servizi in Java e seguo due colleghi più giovani.', tecniche: 'Java:e, Spring Boot:a, PostgreSQL:a, Angular:i, Docker:i, Git:a', soft: 'Problem solving, Lavoro di squadra', lingue: 'Italiano:M, Inglese:B2', cert: [['AWS Certified Developer - Associate', '2024-01', '2027-01']], esp: [['Developer Sr', 'Azienda di prova Alfa', 'Utility', '2019-04', '', 'Sviluppo di servizi per la gestione dei contatori.\nDefinizione delle prove automatiche.'], ['Developer', 'Società di prova Beta', 'Media', '2015-09', '2019-03', 'Sviluppo di applicazioni web per la redazione.']], studi: [['Informatica', TRI, 'Università di Esempio', '2015']] },
  'Sara Conti': { ruolo: 'Functional Analyst', aggiornato: '2026-09-14', tecniche: 'Jira:a, SQL:i, Confluence:a, MS Excel:e', soft: 'Capacità di analisi, Ascolto attivo, Comunicazione efficace', lingue: 'Italiano:M, Inglese:C1, Tedesco:B1', cert: [['Professional Scrum Master I', '2022-05']], esp: [['Functional Analyst', 'Azienda di prova Alfa', 'Banking & Insurance', '2018-01', '', 'Raccolta dei requisiti e documentazione funzionale.']], studi: [['Economia Aziendale', 'Ciclo Unico', 'Università di Esempio', '2017']] },
  'Davide Greco': { ruolo: 'Developer', aggiornato: '2026-12-10', tecniche: 'Java:i, SQL:i, JavaScript:i, Git:i', lingue: 'Italiano:M, Inglese:B1', esp: [['Developer', 'Azienda di prova Alfa', 'Utility', '2023-02', '', 'Sviluppo e correzione di servizi in Java.']], studi: [['Istituto Tecnico Tecnologico Informatica e Telecomunicazioni', DIP, 'Istituto tecnico di Esempio', '2020']] },
  'Marta Villa': { ruolo: 'Developer Jr', aggiornato: '2026-12-12', tecniche: 'TypeScript:i, Angular:i, HTML:a, CSS:a, Git:b', soft: 'Autonomia, Creatività', lingue: 'Italiano:M, Inglese:B2, Francese:A2', esp: [['Developer Jr', 'Azienda di prova Alfa', 'Utility', '2025-01', '', 'Sviluppo di pagine web.']], studi: [['Informatica', TRI, 'Università di Esempio', '2024']] },
  'Paolo Neri': { ruolo: 'Network Service Manager', aggiornato: '2026-08-30', tecniche: 'Linux:e, Docker:a, Kubernetes:a, VMWare:e, Red Hat Ansible:a', soft: 'Gestione dello stress, Organizzazione del lavoro', lingue: 'Italiano:M, Inglese:B2', cert: [['Cisco Certified Network Associate', '2024-01', '2027-01'], ['ITIL 4 Foundation Certificate in IT Service Management', '2021-04']], esp: [['Network Service Manager', 'Azienda di prova Alfa', 'Telco', '2017-06', '', 'Coordinamento dell’esercizio di reti e sistemi.']], studi: [['Ingegneria Delle Telecomunicazioni', MAG, 'Politecnico di Esempio', '2006']] },
  'Chiara Fontana': { ruolo: 'Cloud&Devops Engineer', aggiornato: '2026-11-03', tecniche: 'Kubernetes:e, Docker:e, Jenkins:a, Python:i, Linux:a, Azure DevOps:a', soft: 'Problem solving, Autonomia', lingue: 'Italiano:M, Inglese:C1', cert: [['AWS Certified Cloud Practitioner', '2024-03', '2027-03'], ['Microsoft Certified: Azure Fundamentals', '2023-11']], esp: [['Cloud&Devops Engineer', 'Azienda di prova Alfa', 'Telco', '2020-10', '', 'Automazione dei rilasci e gestione dei cluster.']], studi: [['Informatica', MAG, 'Università di Esempio', '2020']] },
  'Andrea Sala': { ruolo: 'System Administrator', aggiornato: '2026-07-21', tecniche: 'Linux:a, VMWare:i, MySQL:i', lingue: 'Italiano:M, Inglese:A2', esp: [['System Administrator', 'Azienda di prova Alfa', 'Government', '2016-02', '', 'Gestione dei server e delle copie di sicurezza.']], studi: [['Perito Informatico', DIP, 'Istituto tecnico di Esempio', '2010']] },
  'Francesca Riva': { ruolo: 'Head of AI Research', aggiornato: '2026-11-11', tecniche: 'Python:e, PyTorch:e, SQL:a, Pandas:e, Docker:i', soft: 'Leadership, Pensiero critico', lingue: 'Italiano:M, Inglese:C1, Tedesco:A2', esp: [['Head of AI Research', 'Azienda di prova Alfa', 'Innovation & R&D', '2019-01', '', 'Definizione dei temi di ricerca e guida del gruppo.']], studi: [['Dottorato In Informatica', 'Terzo Ciclo (Dottorato)', 'Università di Esempio', '2013'], ['Matematica', MAG, 'Università di Esempio', '2009']] },
  'Tommaso Gatti': { ruolo: 'Data Scientist', aggiornato: '2026-12-01', tecniche: 'Python:a, Pandas:a, SQL:a, PowerBI:i, PyTorch:i', soft: 'Capacità di analisi, Pensiero critico', lingue: 'Italiano:M, Inglese:C1', cert: [['Microsoft Certified: Azure AI Engineer Associate', '2026-02', '2027-02']], esp: [['Data Scientist', 'Azienda di prova Alfa', 'Energy', '2021-03', '', 'Modelli di previsione dei consumi.']], studi: [['Scienze Statistiche', MAG, 'Università di Esempio', '2020']] },
  'Irene Costa': { ruolo: 'Data Engineer', aggiornato: '2026-10-19', tecniche: 'Python:a, SQL:e, Apache Spark:a, PostgreSQL:a, Docker:i', soft: 'Precisione', lingue: 'Italiano:M, Inglese:B2, Spagnolo:C1', esp: [['Data Engineer', 'Azienda di prova Alfa', 'Energy', '2022-06', '', 'Flussi di raccolta e controllo dei dati.']], studi: [['Data Science', MAG, 'Università di Esempio', '2022']] },
  'Nicola Serra': { ruolo: 'Experience Manager', aggiornato: '2026-06-08', tecniche: 'Figma:a, Prototyping:e, Design Thinking:e', soft: 'Creatività, Leadership', lingue: 'Italiano:M, Inglese:C1', esp: [['Experience Manager', 'Azienda di prova Alfa', 'Retail & Wholesale', '2018-11', '', 'Guida del gruppo che progetta i servizi digitali.']], studi: [['Design', MAG, 'Politecnico di Esempio', '2010']] },
  'Alice Moro': { ruolo: 'UX_UI Designer', aggiornato: '2026-11-22', tecniche: 'Figma:e, Prototyping:a, HTML:i, CSS:i, Adobe Illustrator:a', soft: 'Creatività, Ascolto attivo', lingue: 'Italiano:M, Inglese:B2, Francese:B2', esp: [['UX_UI Designer', 'Azienda di prova Alfa', 'Media', '2021-01', '', 'Progettazione di interfacce e prove con gli utenti.']], studi: [['Design', MAG, 'Politecnico di Esempio', '2020']] },
  'Valentina Longo': { ruolo: 'HR Manager', aggiornato: '2026-11-30', tecniche: 'MS Excel:a', soft: 'Ascolto attivo, Negoziazione, Gestione dei conflitti', lingue: 'Italiano:M, Inglese:B2', esp: [['HR Manager', 'Azienda di prova Alfa', 'Direzionale', '2016-09', '', 'Gestione e sviluppo delle persone.']], studi: [['Psicologia', MAG, 'Università di Esempio', '2005'], ['Master In Gestione Delle Risorse Umane', MAS, 'Scuola di Esempio', '2007']] }
  // Stefano Barbieri non ha ancora compilato nulla: serve a provare le pagine vuote.
};

const PROFILI: Profilo[] = Object.entries(BOZZE).map(([nome, b]) => {
  const p: Profilo = {
    nome, email: posta(nome), ruolo: b.ruolo, sintesi: b.sintesi ?? '', aggiornato: {},
    tecniche: coppie(b.tecniche).map(([voce, l]) => ({ id: id(), voce, livello: LIV[l] })),
    soft: (b.soft ?? '').split(', ').filter(Boolean).map(voce => ({ id: id(), voce })),
    lingue: coppie(b.lingue).map(([voce, l]) => ({ id: id(), voce, livello: lingua(l) })),
    certificazioni: (b.cert ?? []).map(([voce, conseguita, scadenza = '']) => ({ id: id(), voce, ente: '', conseguita, scadenza })),
    esperienze: (b.esp ?? []).map(([voce, azienda, settore, dal, al, descrizione]) => ({ id: id(), voce, azienda, settore, cliente: '', dal, al, descrizione })),
    istruzione: (b.studi ?? []).map(([voce, livello, istituto, anno]) => ({ id: id(), voce, livello, istituto, anno }))
  };
  for (const s of ['tecniche', 'soft', 'lingue', 'certificazioni', 'esperienze', 'istruzione'] as const) if (p[s].length) p.aggiornato[s] = b.aggiornato;
  p.aggiornato.dati = b.aggiornato;
  return p;
});

const RICHIESTE: Richiesta[] = [
  { id: 'r1', lista: 'tecniche', nome: 'Terraform', gruppo: 'Cloud & Devops', motivo: 'La uso ogni giorno e nella lista trovo solo una voce molto generica.', da: posta('Chiara Fontana'), creata: '2026-12-18T09:20:00Z', stato: 'attesa' },
  { id: 'r2', lista: 'tecniche', nome: 'Tableau', gruppo: 'Analysis', motivo: 'Cruscotti per il progetto sui consumi.', da: posta('Tommaso Gatti'), creata: '2026-12-21T15:05:00Z', stato: 'attesa' }
];

/** Certificazioni ancora da convalidare; tutte le altre risultano già approvate. */
const DA_CONVALIDARE = [['Chiara Fontana', 'Microsoft Certified: Azure Fundamentals', '2026-12-17T10:10:00Z'], ['Sara Conti', 'Professional Scrum Master I', '2026-12-22T08:45:00Z']];
const RINNOVI: [string, string, string, string, Partial<Rinnovo>?][] = [
  ['Tommaso Gatti', 'Microsoft Certified: Azure AI Engineer Associate', '2026-12-10T09:00:00Z', '', { stato: 'carico', gestita: posta('Stefano Barbieri') }],
  ['Paolo Neri', 'Cisco Certified Network Associate', '2026-12-15T14:30:00Z', 'Serve per il presidio delle reti: scade a gennaio.'],
  ['Luca Ferri', 'AWS Certified Developer - Associate', '2026-12-21T11:20:00Z', '']
];

/** Copia nuova a ogni avvio. L'ente delle certificazioni viene dalla lista, come accade quando si seleziona la voce. */
export function datiDiProva(liste: Liste): DatiArchivio {
  const enti = new Map(liste.certificazioni.map(c => [c.nome, c.gruppi?.[0] ?? '']));
  const profili = structuredClone(PROFILI);
  for (const c of profili.flatMap(p => p.certificazioni)) c.ente = enti.get(c.voce) ?? '';
  const convalide = profili.flatMap(p => p.certificazioni.map((c, i): Convalida => {
    const attesa = DA_CONVALIDARE.find(([nome, voce]) => nome === p.nome && voce === c.voce);
    return { id: `c-${p.email}-${i}`, dati: { ...c }, da: p.email, ...(attesa ? { creata: attesa[2], stato: 'attesa' } : { creata: p.aggiornato.certificazioni!, stato: 'approvata', decisaIl: p.aggiornato.certificazioni }) };
  }));
  const rinnovi = RINNOVI.flatMap(([nome, voce, creata, messaggio, altro], i): Rinnovo[] => {
    const c = profili.find(p => p.nome === nome)!.certificazioni.find(x => x.voce === voce);
    return c ? [{ id: `n${i}`, cert: c.id, voce, ente: c.ente, scadenza: c.scadenza, messaggio, da: posta(nome), creata, stato: 'coda', ...altro }] : [];
  });
  return { persone: PERSONE, profili, liste, richieste: structuredClone(RICHIESTE), convalide, rinnovi };
}
