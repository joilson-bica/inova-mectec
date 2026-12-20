// Gera o guia público como HTML pronto, para a Vercel (vercel.json).
// Só o que este script copia vai para a internet: nada do painel, da API ou dos manuais.
import {cpSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {capa,idiomas,telas} from '../app/guia/textos.ts'

// Endereço publicado da central, o mesmo que está no PDF do guia.
const central='https://mectec-central-manuais-rg.mectec-rg.chatgpt.site/'
const raiz=fileURLToPath(new URL('../',import.meta.url)),saida=path.join(raiz,'guia-estatico')
const limpo=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const link=(lingua,tela)=>'/'+[lingua!=='pt'&&lingua,tela].filter(Boolean).join('/')
const foto=(nome,alt,legenda)=>`<figure class="${nome}"><div class="frame"><img src="/guia-publico/${nome}.webp" alt="${limpo(alt)}" width="840" height="840"></div>${legenda?`<figcaption>${limpo(legenda)}</figcaption>`:''}</figure>`

function conteudo(t,lingua,tela){
 if(!tela)return `<h2>${limpo(t.pergunta)}</h2>
<ul class="choices">${telas.map(x=>`<li><a class="${x}" href="${link(lingua,x)}"><span class="photo"><img src="/guia-publico/${capa[x]}.webp" alt="" width="840" height="840"></span><span class="label"><b>${limpo(t[x].nome)}</b><span>${limpo(t[x].resumo)}</span></span></a></li>`).join('')}</ul>
<p class="hint"><a href="/guia-publico/guia-de-operacao.pdf" download>${limpo(t.baixar)}</a></p>`
 const tecla=tela==='lavadora'?'F2':'PGM'
 const corpo=tela==='pagamento'
  ?`<div class="due"><section class="stop"><h2>${limpo(t.pagamento.aviso)}</h2><p>${limpo(t.pagamento.texto)}</p></section>
<div class="pair">${foto('lavadora-pagamento','Aguardando pagamento',t.lavadora.nome)}${foto('secadora-pagamento','Aguardando pagamento',t.secadora.nome)}</div></div>`
  :`<div class="howto">${foto(tela,t[tela].foto)}
<ol><li><h2>${limpo(t.escolha[0])}</h2><p>${limpo(t.escolha[1])}</p><div class="keys" aria-hidden="true"><kbd class="up"></kbd><kbd class="down"></kbd></div></li><li><h2>${limpo(t.inicio)} ${tecla}</h2><p>${limpo(t.confira)}</p><div class="keys" aria-hidden="true"><kbd class="on">${tecla}</kbd></div></li></ol></div>`
 return `${corpo}
<nav class="next" aria-label="${limpo(t.titulo)}"><a href="${link(lingua)}">‹ ${limpo(t.menu)}</a>${telas.filter(x=>x!==tela).map(x=>`<a href="${link(lingua,x)}">${limpo(t[x].nome)}</a>`).join('')}</nav>`
}

function pagina(lingua,tela){
 const t=idiomas[lingua],nome=tela?t[tela].nome:t.titulo
 const titulo=(tela?nome+' • '+t.titulo:nome)+' • INOVA + MECTEC'
 const descricao=tela?t[tela].resumo:telas.map(x=>t[x].nome+': '+t[x].resumo).join('. ')+'.'
 return `<!doctype html>
<html lang="${t.codigo}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${limpo(titulo)}</title>
<meta name="description" content="${limpo(descricao)}">
<meta name="theme-color" content="#0c0d0f">
<link rel="preload" href="/fontes/lexend.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/estilo.css">
</head>
<body>
<header><div><img class="inova" alt="INOVA" src="/marca_inova.png" width="441" height="96"><img class="mectec" alt="MECTEC" src="/marca_mectec.png" width="546" height="106"></div></header>
<main><div class="${tela?'guide':'guide home'}">
<div class="hero"><div class="title"><h1>${limpo(nome)}</h1><nav class="langs" aria-label="${limpo(t.idioma)}">${Object.keys(idiomas).map(l=>`<a href="${link(l,tela)}" lang="${idiomas[l].codigo}"${l===lingua?' aria-current="true"':''}>${l.toUpperCase()}</a>`).join('')}</nav></div>${tela?'':`
<section class="manual-access"><h2>${limpo(t.area)}</h2><p>${limpo(t.acesso)}</p><a class="cta full" href="${central}">${limpo(t.abrir)}</a></section>`}</div>
${conteudo(t,lingua,tela)}
</div></main>
</body>
</html>
`
}

rmSync(saida,{recursive:true,force:true});mkdirSync(saida,{recursive:true})
for(const arquivo of ['guia-publico','fontes','marca_inova.png','marca_mectec.png'])cpSync(path.join(raiz,'public',arquivo),path.join(saida,arquivo),{recursive:true})
cpSync(path.join(raiz,'app/globals.css'),path.join(saida,'estilo.css'))
let total=0
for(const lingua of Object.keys(idiomas))for(const tela of [undefined,...telas]){
 const arquivo=path.join(saida,lingua==='pt'?'':lingua,(tela||'index')+'.html')
 mkdirSync(path.dirname(arquivo),{recursive:true});writeFileSync(arquivo,pagina(lingua,tela));total++
}
console.log('Guia gerado em guia-estatico: '+total+' páginas.')
