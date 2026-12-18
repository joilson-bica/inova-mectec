import {books,lengths} from '../../app/books'
const tips=[
 ['Ir para uma página','Digite o número no campo ao lado de "Página" e confirme.'],
 ['Avançar e voltar','Use os botões do rodapé. No computador, as setas do teclado.'],
 ['Ver detalhes','Toque em Ampliar e arraste a página para os lados.'],
 ['Atalhos na página','Áreas do índice abrem direto o trecho, como os botões abaixo.'],
 ['Identificação','Seu e-mail e o horário aparecem sobre todas as páginas.'],
]
/** Página fictícia para testar o leitor sem os arquivos dos manuais. */
export function samplePage(b:number,p:number){
 const text=tips.map(([t,d],i)=>`<text x="80" y="${440+i*118}" font-size="32" font-weight="700" fill="#102541">${t}</text><text x="80" y="${484+i*118}" font-size="28" fill="#465b72">${d}</text>`).join('')
 const link=(x:number,label:string)=>`<rect x="${x}" y="1080" width="400" height="90" rx="12" fill="#e8eff6"/><text x="${x+200}" y="1136" font-size="30" text-anchor="middle" fill="#073e65">${label}</text>`
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1414" viewBox="0 0 1000 1414" font-family="system-ui,sans-serif"><rect width="1000" height="1414" fill="#fff"/><text x="80" y="140" font-size="30" fill="#8f3d0e">Página de exemplo: falta o arquivo deste manual</text><text x="80" y="225" font-size="50" font-weight="700" fill="#102541">${books[b]}</text><text x="80" y="320" font-size="38" fill="#102541">Como usar o leitor</text>${text}${link(80,'Voltar aos manuais')}${p?link(520,'Ir para a capa'):''}<text x="920" y="1330" font-size="30" text-anchor="end" fill="#465b72">${p+1} de ${lengths[b]}</text></svg>`
 const links:any[]=[[8,76.4,40,6.4,[0,0]]]
 if(p)links.push([52,76.4,40,6.4,[b,0]])
 return {links,image:new Blob([svg],{type:'image/svg+xml'})}
}
