// Exemples uniquement. Les montants sont en unités mineures, pour un unique compte rapproché.
const assert=require('node:assert/strict')
function plafond(x){
 if(x.rapproche!==true||x.fraisConnus!==true||x.recent!==true||!x.devise||x.devise!==x.deviseBanque)return null
 const keys=['commissions','identites','boutique','corrections','retire','engage','banque','pros','bloque','reserves']
 if(keys.some(k=>!Number.isSafeInteger(x[k])||x[k]<0))return null
 const [c,i,b,a,r,e,t,p,l,s]=keys.map(k=>BigInt(x[k]))
 // Le solde bancaire comprend ici encore les retraits engagés.
 const gains=c+i+b-a-r-e,libre=t-p-l-s-e
 return Number(gains<=0n||libre<=0n?0n:gains<libre?gains:libre)
}
const exemple={rapproche:true,fraisConnus:true,recent:true,devise:'EUR',deviseBanque:'EUR',commissions:3000,identites:800,boutique:5500,corrections:0,retire:2000,engage:0,banque:72000,pros:29000,bloque:21600,reserves:13000}
const cas=[[{},7300],[{banque:65000},1400],[{pros:39000},0],[{engage:5000},2300],[{retire:9300},0],[{corrections:8000},0],[{deviseBanque:'USD'},null],[{recent:false},null],[{fraisConnus:false},null],[{rapproche:false},null],[{bloque:undefined},null],[{pros:-1},null],[{pros:1.2},null],[{banque:999999},7300]]
for(const [delta,val] of cas)assert.equal(plafond({...exemple,...delta}),val)
// 21/12/2026 (FLO) — la fonction du serveur (backend/src/services/companyCapV4.js) doit donner EXACTEMENT les mêmes
// résultats que cette référence : mêmes 14 cas, puis 2 000 tirages pseudo-aléatoires déterministes.
const serveur=require('../../backend/src/services/companyCapV4').plafond
for(const [delta,val] of cas)assert.equal(serveur({...exemple,...delta}),val)
let graine=2112;const alea=()=>{graine=(graine*1103515245+12345)%2147483648;return graine}
for(let n=0;n<2000;n++){const x={...exemple};for(const k of ['commissions','identites','boutique','corrections','retire','engage','banque','pros','bloque','reserves'])x[k]=alea()%90000;if(n%50===0)x.pros=-1;assert.equal(serveur(x),plafond(x))}
module.exports={plafond,exemple,cas}
console.log(cas.length+' contrôles du plafond réussis (référence et serveur identiques, + 2000 tirages)')
