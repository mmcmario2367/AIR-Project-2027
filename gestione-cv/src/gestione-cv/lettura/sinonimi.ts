/* Parole usate spesso nei CV che corrispondono a una voce delle liste scritta in modo diverso.
   Se la voce di destinazione non è nella lista, il sinonimo viene ignorato. */
import type { NomeLista } from '../tipi';

export const SINONIMI: Partial<Record<NomeLista, Record<string, string>>> = {
  tecniche: {
    'C#': 'Microsoft C#', 'React': 'react.js', 'ReactJS': 'react.js', 'Vue.js': 'Vue', 'NodeJS': 'Node.js', 'Node': 'Node.js',
    'Power BI': 'PowerBI', 'Excel': 'MS Excel', 'Microsoft Excel': 'MS Excel', 'Hibernate': 'Hibernate ORM', 'Ansible': 'Red Hat Ansible',
    'SQL Server': 'Microsoft SQL Server on Premises', 'Microsoft SQL Server': 'Microsoft SQL Server on Premises', 'Spark': 'Apache Spark',
    'Kafka': 'Cross-Cutting Concerns Kafka - Confluent', 'Apache Kafka': 'Cross-Cutting Concerns Kafka - Confluent',
    'MongoDB': 'Mongo', 'Postgres': 'PostgreSQL', 'JS': 'JavaScript', 'HTML5': 'HTML', 'CSS3': 'CSS', 'Kubernets': 'Kubernetes', 'K8s': 'Kubernetes',
    'Agile': 'Agile Methods', 'Grafana': 'Graphana', '.NET': 'Microsoft .NET', 'VB.NET': 'Microsoft Programming Languages VB.NET', 'AWS EC2': 'Amazon Elastic Compute Cloud (Amazon EC2)'
  },
  lingue: {
    English: 'Inglese', French: 'Francese', German: 'Tedesco', Spanish: 'Spagnolo', Italian: 'Italiano', Portuguese: 'Portoghese', Chinese: 'Cinese',
    Russian: 'Russo', Arabic: 'Arabo', Japanese: 'Giapponese', Dutch: 'Olandese', Polish: 'Polacco', Romanian: 'Rumeno', Romeno: 'Rumeno', Greek: 'Greco', Turkish: 'Turco', Ukrainian: 'Ucraino', Albanian: 'Albanese'
  },
  ruoli: {
    'Sviluppatore': 'Developer', 'Sviluppatrice': 'Developer', 'Programmatrice': 'Developer', 'Analista Programmatrice': 'Developer', 'Programmatore': 'Developer', 'Software Developer': 'Developer', 'Software Engineer': 'Developer', 'Sviluppatore Software': 'Developer', 'Java Developer': 'Developer', 'Full Stack Developer': 'Developer', 'Frontend Developer': 'Developer', 'Backend Developer': 'Developer',
    'Sistemista': 'System Administrator', 'Amministratore di sistema': 'System Administrator', 'Analista Funzionale': 'Functional Analyst', 'Analista Programmatore': 'Developer', 'Analista Tecnico': 'Technical Analyst',
    'DevOps Engineer': 'Cloud&Devops Engineer', 'Cloud Engineer': 'Cloud&Devops Engineer', 'Capo Progetto': 'Project Manager', 'Responsabile di Progetto': 'Project Manager', 'PM': 'Project Manager', 'PMO': 'PMO Specialist',
    'Software Architect': 'Architect', 'Solution Architect': 'Architect', 'Architetto Software': 'Architect', 'UX Designer': 'UX_UI Designer', 'UI Designer': 'UX_UI Designer', 'UX/UI Designer': 'UX_UI Designer',
    'Software Tester': 'Tester', 'QA Engineer': 'Tester', 'Test Engineer': 'Tester', 'Database Administrator': 'DataBase Administrator', 'DBA': 'DataBase Administrator', 'Recruiter': 'HR Recruiter', 'Contabile': 'Accountant', 'Ricercatore': 'Researcher'
  },
  istruzione: { 'Computer Science': 'Informatica', 'Computer Engineering': 'Ingegneria Informatica', 'Scientific High School': 'Liceo scientifico', 'Maturità scientifica': 'Liceo scientifico', 'Maturità classica': 'Liceo classico', 'Economics': 'Economia', 'Mathematics': 'Matematica', 'Physics': 'Fisica' }
};
