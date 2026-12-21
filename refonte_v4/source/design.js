function create(data,logo,rex){
let I='#31170F',M='#714B39',B='#184EB1',G='#056843',O='#BF310B',P='#A21950',D='#FFFAF4',white='#FFFFFF'
const col=[O,B,G,P],soft=['#FFE9D9','#E7EFFF','#E0F6E9','#FFE6EF']
const groups=[...new Set(data.map(p=>p.group))]
const get=id=>data.find(p=>p.id===id)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const finance={
income:[['Disponible HoPetSit','73 €','Après retrait de 20 €'],['Net des ventes du jour','93 €','73 € disponibles + 20 € retirés'],['Fonds libres','84 €','720 € réglés − 636 € engagés']],
payments:[['Paiements reçus','444 €','4 références distinctes'],['Part des pros','370 €','Dont 180 € encore bloqués'],['Commissions brutes','74 €','Dont 36 € encore bloqués']],
wallets:[['Dû aux prestataires','290 €','Somme protégée'],['Retirable par les pros','130 €','Sans retrait demandé'],['En cours de virement','160 €','Déjà réservés une seule fois']],
withdrawals:[['Virements en cours','160 €','Ne pas renvoyer'],['Déjà viré','100 €','2 retraits confirmés'],['En échec','0 €','Aucune action nécessaire']],
books:[['Trésorerie libre','84 €','Avant plafond des gains'],['Fonds réservés','636 €','290 € + 216 € + 130 €'],['Disponible HoPetSit','73 €','Limité aux gains non retirés']],
dashboard:[['Commissions','32 €','2 € de frais  •  Net 30 €'],['Ventes identité','9 €','1 € de frais  •  Net 8 €'],['Ventes boutique','60 €','5 € de frais  •  Net 55 €']],
traffic:[['Visites','890','3 sources'],['Demandes','38','4,3 % des visites'],['Réservations payées','7','18,4 % des demandes']],
requests:[['Demandes','6','Dont 1 expirée'],['Sans candidat','1','Début demain'],['Réservation payée','1','Sur 6 demandes']]
}
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M16 21v-2a6 6 0 0 0-12 0v2 M14 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M18 4q6 4 0 8M18 15q4 1 4 6','M3 5h18v16H3zM7 3v5M17 3v5M3 11h18M8 16l2 2 5-5','M3 6l15-3v4M3 7h18v14H3zM21 12h-6v4h6','M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15','M3 20h18M4 16l6-6 4 3 7-9M15 4h6v6','M12 2l9 4v6q0 6-9 10Q3 18 3 12V6zM8 12l3 3 5-6','M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6']
function draw(id,sel=0,filter='',query='',open=-2){
let p=get(id),gi=groups.indexOf(p.group),accent=col[gi%4],pale=soft[gi%4]
let s='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><defs><linearGradient id="hero" x2="95%" y2="35%"><stop stop-color="#B62B0A"/><stop offset="1" stop-color="#F65A16"/></linearGradient></defs>'
const rect=(x,y,w,h,f,r=16,stroke='none')=>s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="1.5"/>'
const t=(x,y,v,z=16,c=I,b=0,a='start',max=900)=>{z=Math.min(z,max/(Math.max(1,String(v).length)*.59));s+='<text x="'+x+'" y="'+y+'" font-size="'+z+'" font-weight="'+(b?700:400)+'" font-family="Poppins,Arial,sans-serif" fill="'+c+'" text-anchor="'+a+'">'+esc(v)+'</text>'}
const img=(x,y,w,h,url)=>s+='<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" href="'+url+'"/>'
const start=(key,label)=>s+='<g role="button" tabindex="0" aria-label="'+esc(label)+'" data-k="'+esc(key)+'">'
const end=()=>s+='</g>'
const line=(x,y,w)=>rect(x,y,w,1.3,'#F1E2D7',0)
const icon=(x,y,i,c)=>s+='<path d="'+icons[i]+'" transform="translate('+x+' '+y+')" stroke="'+c+'" stroke-linejoin="round" fill="none" stroke-width="2" stroke-linecap="round"/>'
const link=(x,y,w,label,k,f,c)=>{start(k,label);rect(x,y,w,40,f,12);t(x+w/2,y+26,label,15,c,1,'middle',w-14);end()}
const words=(x,y,v,len,size=15)=>{let l='',j=0;for(let w of v.split(' ')){if((l+w).length>len){t(x,y+j*23,l,size,M);l='';j++}l+=w+' '}t(x,y+j*23,l,size,M)}
rect(0,0,1600,1000,D,0);rect(0,0,296,1000,white,0)
start('dashboard','Accueil');img(27,20,209,59,logo);end()
t(33,101,'ADMINISTRATION',12,O,1)
let y=124
groups.forEach((g,i)=>{
let active=i===(open===-2?gi:open)
start('group:'+i,g)
rect(15,y,266,45,active?'#FFEDDF':white,11);icon(28,y+11,i,active?O:M);t(64,y+29,g,15,active?O:I,1,'start',185);t(257,y+28,active?'−':'+',18,M,1);end();y+=51
if(active)data.filter(o=>o.group===g).forEach(o=>{
start(o.id,o.title);rect(28,y,253,36,o.id===id?'url(#hero)':white,10);t(40,y+24,o.title,14,o.id===id?white:M,o.id===id,'start',231);end();y+=37})
})
line(24,930,244);t(30,960,'HoPetSit   /   Démo locale',14,M,1)
rect(296,0,1304,80,white,0)
t(330,48,'Admin   /   '+p.group,17,M,1)
rect(1240,21,321,38,'#FFEFDF',18);t(1400,46,'Données fictives   •   21 déc. 2026',15,O,1,'middle')
t(333,137,p.title,34,I,1);t(333,172,p.desc,17,M)
link(1341,109,218,'Toutes les pages   ›','index','#FFE5D1',O)
let metrics=finance[id]
if(!metrics){
let states=[...new Set(p.rows.map(r=>r[3]))]
metrics=[['Total de la liste',String(p.rows.length),p.head[0]],...states.slice(0,2).map(st=>[st,String(p.rows.filter(r=>r[3]===st).length),p.head[3]])]
}
metrics.forEach(([label,val,note],i)=>{
let x=333+i*415,j=i===0?0:i===1?1:2,hero=i===0
let keys={dashboard:['income','identity','shop'],income:['books','payments','books'],payments:['payments','wallets','income'],wallets:['wallets','wallets','withdrawals'],books:['books','wallets','income'],requests:['requests','filter:Sans candidat','filter:Payée']}
let k=keys[id]?.[i]||(!finance[id]&&i?'filter:'+label:'filter:')
start(k,label);rect(x,202,397,145,hero?'url(#hero)':soft[j],20)
t(x+21,237,label,18,hero?white:col[j],1,'start',hero?250:340)
t(x+21,291,val,37,hero?white:col[j],1,'start',255)
t(x+21,324,note,14,hero?white:col[j],1,'start',hero?260:356)
if(hero)img(x+276,220,110,110,rex)
end()})
if(id==='dashboard'){
rect(333,366,1227,76,white)
;[['Inscrits','8','members'],['Demandes','6','requests'],['Candidatures','15','requests'],['Rencontres','3','meetings'],['Paiements','4','payments']].forEach(([k,v,to],i)=>{let x=343+242*i;start(to,k);rect(x,374,235,60,white,10);t(x+13,413,v,26,col[i%4],1);t(x+60,411,k,16,I,1);end()})
}else{
let links=id==='payments'?['income','wallets','withdrawals','shop']:p.links
let x=333
for(let k of links){let a=get(k).title,w=Math.min(300,Math.max(136,a.length*9+43));link(x,381,w,a+'  ›',k,'#FFEFE2','#963C19');x+=w+12}
}
let list=p.rows.map((r,j)=>({r,j})).filter(o=>(!filter||o.r[3]===filter)&&o.r.join(' ').toLowerCase().includes(query.toLowerCase()))
let cur=list.find(o=>o.j===sel)||list[0],x0=333
rect(333,456,786,506,white,20,'#F5E5D9');rect(1136,456,424,506,white,20,'#F5E5D9')
t(355,495,id==='dashboard'?'Priorités du jour':id==='payments'?'Paiements des réservations':id==='income'?'Ventes du jour':p.title,20,I,1,'start',475)
link(899,469,196,filter?'Effacer le filtre  ×':'Filtrer   ⌄',filter?'filter:':'filters',pale,accent)
let cols=[355,550,746,927]
p.head.forEach((a,i)=>t(cols[i],536,a,14,M,1,'start',164));line(352,549,747)
if(!list.length)t(355,600,'Aucun résultat pour cette recherche.',17,M)
list.forEach(({r,j},i)=>{
let yy=558+i*64,chosen=cur.j===j
start('row:'+j,r[0]);rect(344,yy,762,58,chosen?'#FFF1E3':white,12)
if(chosen)rect(344,yy+7,4,44,O,2)
r.slice(0,3).forEach((a,k)=>t(cols[k],yy+35,a,15,k===0?I:M,k===0,'start',k===2?169:182))
let v=r[3],u=/Litige|Urgent|vérifier|traiter|Erreur|Signalé|Suspendu|Sans candidat|Contesté/i.test(v)?3:/attente|confirmer|choisir|préparer|payer|exam|cours|Brouillon|relancer/i.test(v)?0:/actif|payé|disponible|confirm|viré|réglé|vérifié|publié|résolu|termin|€|^\d/i.test(v)?2:1
rect(917,yy+11,159,36,soft[u],14);t(996,yy+34,v,14,col[u],1,'middle',148);t(1090,yy+36,'›',19,O,1)
end()
})
if(list.length<6)t(356,933,list.length+' sur '+p.rows.length+'   •   Sélectionnez une ligne pour le détail',14,M)
if(cur){
const {r,j}=cur
t(1159,495,'DÉTAIL   /   '+(j+1)+' SUR '+p.rows.length,13,O,1)
t(1159,535,r[0],25,I,1,'start',371)
const item=(yy,a,b,c=I)=>{t(1159,yy,a,14,M,0,'start',155);t(1537,yy,b,15,c,1,'end',205)}
if(id==='payments'){
let [who,service,part,comm,fee,state,desc,ref]=[
['Alex','R-801 • Garde',160,32,2,'Retrait demandé','Le règlement Airwallex reste à confirmer. Ne pas émettre un second virement.','V-218'],
['Alex','R-790 • Balade',30,6,null,'Virement confirmé','Le virement au prestataire est terminé. Les frais de cette ancienne vente restent à rapprocher.','V-211'],
['Léa','R-803 • Garde',100,20,null,'Retour à confirmer','Le propriétaire doit confirmer le retour. Les deux parts restent réservées.','Aucun retrait'],
['Emma','R-804 • Garde',80,16,null,'Fonds bloqués','Examiner le litige avant tout mouvement de fonds.','Aucun retrait']][j]
item(569,r[1],r[2]);item(600,'Prestation',service)
rect(1155,618,386,87,soft[2]);t(1170,648,'Part de '+who,16,G,1);t(1523,649,part+' €',21,G,1,'end');t(1170,684,state+'  •  '+ref,14,G,1)
rect(1155,716,386,91,soft[0]);t(1170,748,'Commission brute',16,O,1);t(1523,748,comm+' €',21,O,1,'end');t(1170,783,fee===null?'Net exclu du disponible':'Frais 2 €   •   Net réglé 30 €',15,O,1)
words(1160,839,desc,42);link(1159,904,376,'Portefeuilles et retraits  ›','wallets',soft[2],G)
}else if(id==='income'||id==='books'){
item(576,p.head[1],r[1]);item(611,p.head[2],r[2]);item(646,p.head[3],r[3],G)
line(1158,668,375);t(1159,701,'Plafond HoPetSit • EUR',18,I,1)
item(735,'Net réglé du jour','93 €');item(766,'Déjà retiré','− 20 €');item(797,'Trésorerie libre','84 €')
rect(1156,818,384,64,soft[0]);t(1171,858,'Disponible',17,O,1);t(1524,860,'73 €',26,O,1,'end')
link(1159,902,376,'Comprendre le calcul   ›','calc',soft[0],O)
}else{
r.slice(1).forEach((a,k)=>item(581+k*41,p.head[k+1],a,k===2?accent:I))
line(1159,695,375)
t(1159,732,id==='dashboard'?'Prochaine étape':'À contrôler',18,I,1)
let note=id==='dashboard'?['Consulter les confirmations de restitution avant de libérer les fonds.','Vérifier le statut du règlement Airwallex. Aucun renvoi automatique.','Vérifier la chronologie de la prestation et les preuves autorisées.','Trouver les demandes sans candidat et examiner les relances disponibles.'][j]:p.note
words(1159,766,note,43,14)
let target=p.links[id==='dashboard'?j:0]
link(1159,902,376,get(target).title+'   ›',target,pale,accent)
}}
t(333,987,'Aperçu interactif   •   Les actions financières et administratives sont désactivées.',13,M)
return s+'</svg>'
}
return {draw,get,groups}
}
