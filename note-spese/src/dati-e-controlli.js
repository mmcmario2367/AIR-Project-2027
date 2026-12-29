'use strict';
const KEY='spindox-note-spese-v1';
const CATS={pasto:'Pasto',alloggio:'Alloggio',taxi:'Taxi e NCC',treno:'Treno e aereo',mezzi:'Mezzi pubblici locali',park:'Pedaggi e parcheggi',km:'Rimborso chilometrico',abb:'Abbonamento trasporto pubblico'};
const PAG={carta:'Carta',app:'App di pagamento',bonifico:'Bonifico',contanti:'Contanti'};
const LUOGO={fuori:'Italia, fuori dal comune di lavoro',comune:'Comune della sede di lavoro',estero:'Estero'};
const POLICY=()=>({
 pasto:{max:30,maxE:45,tr:true,cod:'NS01'},alloggio:{max:130,maxE:180,tr:true,cod:'NS02'},taxi:{max:40,maxE:60,tr:true,cod:'NS03'},
 treno:{max:0,maxE:0,tr:false,cod:'NS04'},mezzi:{max:0,maxE:0,tr:false,cod:'NS05'},park:{max:25,maxE:25,tr:false,cod:'NS06'},
 km:{max:0,maxE:0,tr:false,cod:'NS07'},abb:{max:0,maxE:0,tr:false,cod:'NS08'},
 giorni:60,commAbb:'26MOBTRA',minMan:10,minConf:1,minVer:8});
const r2=x=>Math.round((+x+Number.EPSILON)*100)/100;
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function seed(){
 const R=rng(2612),pick=a=>a[Math.floor(R()*a.length)],ri=(a,b)=>a+Math.floor(R()*(b-a+1)),mon=(a,b)=>r2(a+R()*(b-a));
 const N=['Ada','Bruno','Carla','Dario','Elisa','Fabio','Greta','Igor','Lidia','Marta','Nicola','Olga','Piero','Rita','Sergio','Teresa'],C=['Alberini','Bacchelli','Cordara','Dossena','Faldini','Gavioli','Lodetti','Manzelli','Novaresi','Ottaviani','Pedrazza','Quaranti','Ravasio','Solimano','Tornielli','Vigliotti'];
 const SEDI=['Milano','Torino','Roma','Trento'],RDC=['Franca Zambelli','Ugo Mirandola','Paola Castoldi','Renzo Arrigoni','Livia Serrano','Dino Volterra'];
 const emps=[];
 for(let i=0;i<60;i++){const sede=pick(SEDI);emps.push({m:'F'+(1001+i),nome:N[i%16]+' '+C[(i*5+Math.floor(i/16)*3)%16],sede,rdc:RDC[i%6],auto:i%3===0?{targa:'ZZ'+(100+i)+'XX',mod:pick(['Utilitaria benzina','Berlina diesel','Compatta ibrida']),tar:pick([.38,.42,.47,.51])}:null})}
 const COM=[['26C0114','Cliente Alfa'],['26C0127','Cliente Beta'],['26C0133','Cliente Gamma'],['26C0140','Cliente Delta'],['26B0009','Bando Ricerca A',1],['26B0012','Bando Ricerca B',1]];
 const DEST=['Bologna','Verona','Genova','Firenze','Padova','Napoli','Bari','Parma'],EST=['Lugano','Parigi','Monaco'];
 const ES={pasto:['Trattoria del Ponte','Bistrot Centrale','Osteria La Quercia','Caffe Stazione'],alloggio:['Hotel Aurora','Albergo Al Parco','Residenza Belvedere'],taxi:['Radiotaxi Citta','Taxi Cooperativa'],treno:['Ferrovie Demo','Linee Aeree Demo'],mezzi:['Trasporti Urbani Demo'],park:['Autostrade Demo','Parcheggio Centrale'],abb:['Trasporti Urbani Demo']};
 const WD=[1,2,3,4,9,10,11,14,15,16,17,18,21,22,23];let vs=0;
 const dd=(d,m='2026-12')=>m+'-'+String(d).padStart(2,'0');
 const V=(cat,data,imp,luogo,x={})=>{const v={id:'v'+(++vs),cat,data,desc:x.desc||CATS[cat],imp:r2(imp),pag:x.pag||(R()<.8?'carta':'app'),luogo,prova:true,notti:x.notti||1,ok:{},ric:null,excl:false};
  if(cat!=='km')v.g={es:pick(ES[cat]),num:String(ri(100000,999999)),data,imp:v.imp,pag:v.pag};return Object.assign(v,x)};
 const notes=[];
 const occ=new Set(),libero=(e,g,m)=>[0,1,2].every(q=>!occ.has(e+m+(g+q)));
 const mk=(i,mese)=>{let e,g,w=0;do{e=emps[Math.floor(R()*60)];g=pick(WD.filter(x=>![3,4,10,11,17,18].includes(x)&&x<22))}while(!libero(e.m,g,mese)&&++w<200);[0,1,2].forEach(q=>occ.add(e.m+mese+(g+q)));
  const c=pick(COM),n={id:'NS'+mese.slice(2,4)+mese.slice(5)+'-'+String(i).padStart(3,'0'),emp:e.m,mese,comm:c[0],cli:c[1],bando:!!c[2],motivo:'',stato:'Da controllare',rinv:0,voci:[],msg:''};
  const k=R(),D=x=>dd(x,mese);
  if(e.auto&&k<.55){const d=pick(DEST),km=ri(60,420);n.motivo='Visita cliente a '+d;n.voci.push(V('km',D(g),km*e.auto.tar,'fuori',{km,targa:e.auto.targa,aut:true,desc:e.sede+' '+d+' andata e ritorno'}),V('park',D(g),mon(4,22),'fuori'),V('pasto',D(g),mon(11,27),'fuori',{sub:'Pranzo'}))}
  else if(k<.14&&(e.sede==='Roma'||e.sede==='Trento')){n.motivo='Abbonamento mensile';n.comm='26MOBTRA';n.cli='Mobilità dipendenti';n.bando=false;n.voci.push(V('abb',D(1),e.sede==='Roma'?35:30,'comune'))}
  else if(k<.24){n.motivo='Riunione presso cliente in città';n.voci.push(V('taxi',D(g),mon(11,27),'comune'),V('mezzi',D(g),mon(2.2,7),'comune'))}
  else{const est=R()<.14,d=est?pick(EST):pick(DEST),L=est?'estero':'fuori',nt=R()<.6?ri(1,2):0;n.motivo='Trasferta a '+d;
   n.voci.push(V('treno',D(g),mon(28,120),L,{desc:e.sede+' '+d+' andata e ritorno'}));if(nt)n.voci.push(V('alloggio',D(g),mon(78,122)*nt,L,{notti:nt,desc:nt+(nt>1?' notti':' notte')}));
   for(let q=0;q<=nt;q++)n.voci.push(V('pasto',D(g+q),mon(12,28),L,{sub:'Pranzo'}));if(nt)n.voci.push(V('pasto',D(g),mon(17,29),L,{sub:'Cena'}));if(R()<.6)n.voci.push(V('taxi',D(g),mon(10,32),L))}
  n.voci.forEach(v=>{if(['pasto','taxi'].includes(v.cat)&&R()<.09){v.pag='contanti';v.g.pag='contanti'}});
  return n};
 for(let i=1;i<=150;i++)notes.push(mk(i,'2026-12'));
 for(let i=1;i<=4;i++){const n=mk(140+i,'2026-11');n.mese='2026-12';n.rinv=1;notes.push(n)}
 /* anomalie inserite di proposito */
 const T=['mancante','importo','massimale','prova','duplicato','kmcalc','targa','aut','data','vecchia','comm'];let ti=0;
 notes.forEach((n,i)=>{if(i%3!==1||i>146)return;const t=T[ti++%T.length],nk=n.voci.filter(v=>v.g),v=nk[Math.floor(R()*nk.length)],k=n.voci.find(v=>v.cat==='km');
  if(t==='importo'&&v)v.imp=r2(v.imp+pick([9,10,18,20]));
  else if(t==='massimale'){const p=n.voci.find(v=>v.cat==='pasto'||v.cat==='taxi');if(p){p.imp=mon(48,68);p.g.imp=p.imp}}
  else if(t==='prova'&&v){const p=n.voci.find(v=>['pasto','taxi','alloggio'].includes(v.cat)&&v.pag!=='contanti');if(p)p.prova=false}
  else if(t==='duplicato'&&i>3){const o=notes[i-2],ov=o.voci.find(x=>x.g);if(ov)n.voci.push(Object.assign(JSON.parse(JSON.stringify(ov)),{id:'v'+(++vs)}))}
  else if(t==='data'&&v)v.g.data=v.g.data.slice(0,8)+'0'+(1+(+v.g.data.slice(8)%9));
  else if(t==='vecchia'&&v&&n.voci.length>1){v.data='2026-10-02';v.g.data=v.data}
  else if(k&&t==='kmcalc')k.imp=r2(k.imp*1.2);else if(k&&t==='targa')k.targa='ZZ999QQ';else if(k&&t==='aut')k.aut=false;
  else if(v){if(n.voci[0].cat==='abb')n.comm='26C0114';else v.g=null}});
 notes.forEach((n,i)=>{const h=i%12;if(h===5)n.stato='Da approvare';else if(h===8&&n.voci.every(v=>v.g)&&i<100&&i%3!==1)n.stato='Validata'});
 let q=0;notes.forEach(n=>{if(n.stato==='Da controllare'&&n.voci.some(v=>!v.g&&v.cat!=='km')&&q<5){q++;n.stato='Da integrare';n.msg='Manca il giustificativo di una spesa. Puoi caricarlo e inviare di nuovo la nota?'}});
 return {v:1,mese:'2026-12',emps,comm:COM,notes,policy:POLICY(),log:[{t:new Date().toISOString(),chi:'Sistema',cosa:'Caricati i dati dimostrativi: 60 dipendenti e '+notes.length+' note spese fittizie',nid:''}],soll:{},chiusi:{},seq:900};
}
/* motore dei controlli */
const RULES={R01:'Giustificativo mancante',R02:'Importo diverso dal giustificativo',R03:'Data diversa dal giustificativo',R04:'Possibile duplicato',R05:'Importo oltre il massimale',R06:'Manca la prova di pagamento',R07:'Targa non registrata',R08:'Trasferta in auto non autorizzata',R09:'Calcolo chilometrico errato',R10:'Spesa troppo vecchia',R11:'Commessa non corretta',R12:'Abbonamento gestito da Facility',R13:'Giustificativo da confrontare a vista',R14:'Data futura',T1:'Pagamento non tracciabile',T2:'Vitto o alloggio nel comune di lavoro',T3:'Buono pasto da decurtare'};
const eur=x=>(+x||0).toLocaleString('it-IT',{style:'currency',currency:'EUR',useGrouping:'always'});
const itD=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
const dupKey=v=>v.g&&v.g.num?[v.g.es.trim().toLowerCase(),v.g.num.trim(),v.g.data,(+v.g.imp).toFixed(2)].join('|'):'';
function dupIndex(S){const m={};S.notes.forEach(n=>{if(n.stato!=='Respinta'&&n.stato!=='Bozza')n.voci.forEach(v=>{const k=dupKey(v);if(k&&!v.excl)(m[k]=m[k]||[]).push([n.id,v.id])})});return m}
const fineMese=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0));
function check(S,n,idx){
 const e=S.emps.find(x=>x.m===n.emp),P=S.policy,iss=[];idx=idx||dupIndex(S);let ric=0,es=0,im=0,dich=0;const tk=new Set(),voci={};
 n.voci.forEach(v=>{const p=P[v.cat],imp=+v.imp||0;dich+=imp;
  const add=(r,sev,d,fix)=>iss.push({r,sev,v:v.id,d,fix,ok:v.ok&&v.ok[r]});
  if(v.excl){voci[v.id]={ric:0,es:0,im:0};return}
  if(v.data>new Date().toISOString().slice(0,10)&&v.data>S.mese+'-31')add('R14','blocco','La spesa è datata '+itD(v.data)+'.');
  if(v.cat==='km'){
   const a=e.auto;
   if(!a||a.targa!==String(v.targa||'').toUpperCase())add('R07','blocco',a?`Targa indicata ${v.targa||'assente'}, targa registrata ${a.targa}.`:'Il dipendente non ha un\'auto registrata.');
   if(!v.aut)add('R08','blocco','Non risulta l\'autorizzazione all\'uso dell\'auto propria.');
   if(a){const c=r2((+v.km||0)*a.tar);if(Math.abs(c-imp)>.01)add('R09','blocco',`${v.km||0} km per ${eur(a.tar)} fanno ${eur(c)}, dichiarati ${eur(imp)}.`,c)}
  }else if(!v.g)add('R01','blocco','La spesa non ha uno scontrino, una fattura o un biglietto allegato.');
  else{
   if(v.g.man)add('R13','attenzione','I dati sono stati inseriti a mano dal dipendente: confrontali con il documento.');
   if(Math.abs(v.g.imp-imp)>.01)add('R02','blocco',`Dichiarati ${eur(imp)}, sul giustificativo ${eur(v.g.imp)}.`,Math.min(v.g.imp,imp));
   const gap=(new Date(v.g.data)-new Date(v.data))/864e5;if(v.g.data!==v.data&&!(v.cat==='alloggio'&&gap>0&&gap<=Math.max(1,+v.notti||1)))add('R03','attenzione',`Data dichiarata ${itD(v.data)}, sul giustificativo ${itD(v.g.data)||'non leggibile'}.`);
   const k=idx[dupKey(v)];if(k&&k.length>1&&!(k[0][0]===n.id&&k[0][1]===v.id))add('R04','blocco',`Stesso esercente, numero, data e importo già presenti nella nota ${k[0][0]}.`,0);
   const max=(v.luogo==='estero'?p.maxE:p.max)*(v.cat==='alloggio'?Math.max(1,+v.notti||1):1);
   if(max&&Math.min(imp,v.g.imp)>max+.001)add('R05','attenzione',`Massimale ${eur(max)}, richiesti ${eur(imp)}.`,max);
  }
  if(!n.rinv&&v.data&&(fineMese(n.mese)-new Date(v.data+'T00:00:00Z'))/864e5>P.giorni)add('R10','attenzione',`Spesa del ${itD(v.data)}, oltre il limite di ${P.giorni} giorni.`);
  if(v.cat==='abb'){if(n.comm!==P.commAbb)add('R11','blocco',`Per gli abbonamenti serve la commessa ${P.commAbb}, indicata ${n.comm}.`);
   if(['Milano','Torino'].includes(e.sede))add('R12','blocco',`Per la sede di ${e.sede} l'abbonamento passa da Facility e non dalla nota spese.`,0)}
  const val=v.ric!=null?v.ric:imp;
  let imponibile=false;const vitAll=v.cat==='pasto'||v.cat==='alloggio';
  if(vitAll&&v.luogo==='comune'){imponibile=true;add('T2','auto','Il rimborso concorre al reddito, qualunque sia il pagamento.')}
  else if(p.tr&&v.luogo!=='estero'){if(v.pag==='contanti'){imponibile=true;add('T1','auto','Pagamento in contanti in Italia: rimborso imponibile.')}
   else if(!v.prova)add('R06','attenzione','Senza ricevuta elettronica il rimborso non può essere considerato esente.')}
  if(!v.prova&&v.ok&&v.ok.R06==='imp')imponibile=true;
  if(v.cat==='pasto'&&v.sub==='Pranzo'&&val>0){if(!tk.has(v.data))add('T3','auto',`Pranzo rimborsato il ${itD(v.data)}: un buono pasto in meno.`);tk.add(v.data)}
  voci[v.id]={ric:val,es:imponibile?0:val,im:imponibile?val:0};ric+=val;es+=imponibile?0:val;im+=imponibile?val:0});
 const op=iss.filter(i=>!i.ok&&i.sev!=='auto');
 return {iss,op,voci,dich:r2(dich),ric:r2(ric),es:r2(es),im:r2(im),tk:[...tk],liv:op.some(i=>i.sev==='blocco')?'Bloccata':op.length?'Da verificare':'Conforme'};
}
function righeADP(S,mese){const m={};const idx=dupIndex(S);S.notes.filter(n=>n.mese===mese&&(n.stato==='Validata'||n.stato==='Liquidata')).forEach(n=>{const c=check(S,n,idx);n.voci.forEach(v=>{const x=c.voci[v.id];if(!x.ric)return;const k=n.emp+'|'+v.cat;const r=m[k]=m[k]||{emp:n.emp,cat:v.cat,es:0,im:0};r.es=r2(r.es+x.es);r.im=r2(r.im+x.im)})});return Object.values(m).sort((a,b)=>a.emp.localeCompare(b.emp)||a.cat.localeCompare(b.cat))}
function ticket(S,mese,soloVal){const m={};const idx=dupIndex(S);S.notes.filter(n=>n.mese===mese&&(soloVal?['Validata','Liquidata']:['Validata','Liquidata','Da controllare','Da integrare','Da approvare']).includes(n.stato)).forEach(n=>check(S,n,idx).tk.forEach(d=>{(m[n.emp]=m[n.emp]||{})[d]=n.id}));return Object.entries(m).map(([emp,g])=>({emp,g})).sort((a,b)=>a.emp.localeCompare(b.emp))}
const succ=m=>{let y=+m.slice(0,4),k=+m.slice(5)+1;if(k>12){k=1;y++}return y+'-'+String(k).padStart(2,'0')};
if(typeof module!=='undefined')module.exports={seed,check,dupIndex,righeADP,ticket,succ,r2,RULES};
