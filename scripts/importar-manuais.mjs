// Converte os PDFs da pasta "manuais" para o formato do leitor, só para uso local.
// O nome do arquivo começa com o número do manual: "1 - Lavadora.pdf", "9.pdf".
import {createCipheriv,createHmac,randomBytes} from 'node:crypto'
import {existsSync,mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import path from 'node:path'
import {createCanvas} from '@napi-rs/canvas'
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {projectRoot} from './sites-env.mjs'
import {prepararLocal} from './preparar-local.mjs'
import {books,lengths} from '../app/books.ts'

const source=path.join(projectRoot,'manuais'),target=path.join(projectRoot,'.sites-runtime','pages')
const asset=name=>path.join(projectRoot,'node_modules','pdfjs-dist',name).replaceAll('\\','/')+'/'
const width=1400

mkdirSync(source,{recursive:true});mkdirSync(target,{recursive:true})
const files=readdirSync(source).filter(f=>/\.pdf$/i.test(f)).map(f=>({f,b:Number(f.match(/^\d+/)?.[0])}))
if(!files.length){
 console.log('Coloque os PDFs na pasta "manuais", com o número no começo do nome:\n'+books.slice(1).map((s,i)=>'  '+(i+1)+'.pdf  '+s+' ('+lengths[i+1]+' pág.)').join('\n')+'\nDepois rode de novo: npm run manuais')
 process.exit()
}
if(!existsSync(path.join(projectRoot,'.dev.vars')))await prepararLocal()
const secret=readFileSync(path.join(projectRoot,'.dev.vars'),'utf8').match(/^DOC_KEY=["']?([^"'\r\n]+)/m)?.[1]
if(!secret)throw Error('DOC_KEY não encontrada em .dev.vars.')

let failed=false
for(const {f,b} of files){
 if(!books[b]){console.warn('Ignorado: '+f+'. Comece o nome com um número de 1 a '+(books.length-1)+'.');failed=true;continue}
 try{
  const task=getDocument({data:new Uint8Array(readFileSync(path.join(source,f))),cMapUrl:asset('cmaps'),cMapPacked:true,standardFontDataUrl:asset('standard_fonts'),wasmUrl:asset('wasm'),verbosity:0}),pdf=await task.promise
  const total=Math.min(pdf.numPages,lengths[b])
  if(pdf.numPages!==lengths[b])console.warn('Atenção: '+f+' tem '+pdf.numPages+' página(s) e a central espera '+lengths[b]+' para "'+books[b]+'". Se o PDF estiver certo, ajuste lengths em app/books.ts.')
  for(const old of readdirSync(target))if(old.startsWith(b+'-'))rmSync(path.join(target,old))
  for(let p=0;p<total;p++){
   const page=await pdf.getPage(p+1),base=page.getViewport({scale:1}),viewport=page.getViewport({scale:width/base.width})
   const canvas=createCanvas(Math.round(viewport.width),Math.round(viewport.height))
   await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport}).promise
   const plain=Buffer.concat([Buffer.from(JSON.stringify(await links(pdf,page,viewport,b,total))+'\n'),await canvas.encode('webp',82)])
   const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',createHmac('sha256',secret).update(b+'-'+p).digest(),iv)
   writeFileSync(path.join(target,b+'-'+p+'.bin'),Buffer.concat([iv,cipher.update(plain),cipher.final(),cipher.getAuthTag()]))
   page.cleanup()
  }
  await task.destroy()
  console.log('Pronto: '+books[b]+', '+total+' página(s).')
 }catch(e){console.error('Não foi possível converter '+f+': '+e.message);failed=true}
}
process.exitCode=failed?1:0

/** Áreas clicáveis do PDF, em porcentagem da página: [x, y, largura, altura, destino]. */
async function links(pdf,page,viewport,b,total){
 const out=[]
 for(const a of await page.getAnnotations()){
  if(a.subtype!=='Link')continue
  let to=/^https?:/i.test(a.url||'')?a.url:null
  if(!to&&a.dest){
   const dest=typeof a.dest==='string'?await pdf.getDestination(a.dest):a.dest
   const n=dest&&(typeof dest[0]==='number'?dest[0]:await pdf.getPageIndex(dest[0]).catch(()=>-1))
   if(n>=0&&n<total)to=[b,n]
  }
  if(!to)continue
  const [x1,y1]=viewport.convertToViewportPoint(a.rect[0],a.rect[1]),[x2,y2]=viewport.convertToViewportPoint(a.rect[2],a.rect[3])
  out.push([Math.min(x1,x2)/viewport.width*100,Math.min(y1,y2)/viewport.height*100,Math.abs(x2-x1)/viewport.width*100,Math.abs(y2-y1)/viewport.height*100].map(n=>Number(n.toFixed(2))).concat([to]))
 }
 return out
}
