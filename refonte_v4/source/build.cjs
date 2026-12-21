const fs=require('fs'),sharp=require('sharp'),assert=require('assert')
process.chdir(__dirname+'/..')
const read=n=>fs.readFileSync('source/'+n,'utf8'),b64=n=>fs.readFileSync('source/'+n).toString('base64')
const create=new Function(read('design.js')+';return create')()
let data=[],group
for(let line of read('pages.txt').trim().split(/\r?\n/)){
 if(line.startsWith('#')){group=line.slice(1);continue}
 let [id,title,desc,head,rows,links,note]=line.split('|')
 data.push({id,title,desc,head:head.split(','),rows:rows.split(';').map(x=>x.split(',').map(y=>y.replace(/(\d)·(\d)/g,'$1,$2'))),links:links.split(','),note,group})
}
let args=[data,...['logo.png','rex.png'].map(n=>'data:image/png;base64,'+b64(n))]
const {get,draw}=create(...args)
assert.equal(new Set(data.map(p=>p.id)).size,44)
let docs='# Plan de réalisation\n\nLes identifiants sont propres au prototype. Relever les routes réelles dans le dépôt. Chaque fiche conserve la recherche, les droits et les actions de la version actuelle. Les exemples et compteurs sont illustratifs.\n'
for(let p of data){
 assert(p.links.every(get)&&p.head.length===4&&p.note&&p.rows.length<=6,p.id)
 p.rows.forEach((r,j)=>{assert(r.length===4,p.id+' '+r);assert(!/undefined|NaN/.test(draw(p.id,j,r[3])),p.id)})
 for(let [,k] of draw(p.id).matchAll(/data-k="([^"]+)"/g))assert(get(k)||/^(row:|group:|filter:|filters|index|calc)/.test(k),k)
 docs+='\n## '+p.group+' / '+p.title+'\n\n'+p.desc+'\n\n[Écran](maquettes/'+p.id+'.png) · [Navigation](Apercu.html#'+p.id+')\n\n'+p.head.join(' · ')+'\n\n'+p.note+'\n\nAccès associés — '+p.links.map(k=>get(k).title).join(' / ')+'\n\nRecette — Filtrer sur « '+p.rows[0][3]+' », ouvrir la fiche « '+p.rows[0][0]+' » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.\n'
}
fs.writeFileSync('01-PAGES.md',docs)
fs.writeFileSync('inventaire.csv','\ufeffSection;Page;Clé démo;Route réelle;Droits;Actions avant;Actions après;Tests;Statut\n'+data.map(p=>[p.group,p.title,p.id,'','','','','','À contrôler'].join(';')).join('\n'))
let html=read('shell.html').replace('/*CREATE*/',()=>create.toString()).replace('/*ARGS*/',()=>JSON.stringify(args)).replace('REGULARFONT',b64('Poppins_400Regular.ttf')).replace('BOLDFONT',b64('Poppins_700Bold.ttf'))
new Function(html.split('<script>')[1].split('</script>')[0])
fs.writeFileSync('Apercu.html',html)
;(async()=>{fs.mkdirSync('maquettes',{recursive:true});for(let p of data)await sharp(Buffer.from(draw(p.id))).png().toFile('maquettes/'+p.id+'.png');console.log(data.length+' pages vérifiées et rendues')})()
