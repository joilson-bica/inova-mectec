'use client'
import {useEffect,useState} from 'react'
import {api,when} from './client'
import {books,lengths} from './books'

type Frame={url:string,links:any[],b:number,p:number}
export default function Reader({b,p,email,open,exit,lost}:{b:number,p:number,email:string,open:(loc:number[])=>void,exit:()=>void,lost:()=>void}){
 const [frame,display]=useState<Frame|null>(null),[err,error]=useState(''),[zoom,enlarge]=useState(false),[again,retry]=useState(0)
 const last=lengths[b]-1
 useEffect(()=>{
  let alive=true,url=''
  display(null);error('')
  async function load(){
   const [r,bin]=await Promise.all([api('read',{b,p}),fetch('/pages/'+b+'-'+p+'.bin').catch(()=>null)])
   let links:any[]=[],image:Blob
   if(import.meta.env.DEV&&bin?.status===404){
    // Esta cópia não traz os manuais: em desenvolvimento, mostra uma página de exemplo.
    const {samplePage}=await import('../lib/local/sample-page');({links,image}=samplePage(b,p))
   }else{
    if(!bin?.ok)throw Error('Não foi possível abrir esta página. Verifique a internet e tente novamente.')
    const key=await crypto.subtle.importKey('raw',new Uint8Array(r.key),'AES-GCM',false,['decrypt'])
    const bytes=new Uint8Array(await bin.arrayBuffer())
    const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)))
    const cut=plain.indexOf(10)
    links=JSON.parse(new TextDecoder().decode(plain.slice(0,cut)))
    image=new Blob([plain.slice(cut+1)],{type:'image/webp'})
   }
   if(!alive)return
   url=URL.createObjectURL(image)
   display({url,links,b,p})
   window.scrollTo(0,0)
  }
  load().catch(e=>{if(alive)error(e instanceof Error&&e.name==='Error'?e.message:'O arquivo desta página está danificado. Avise a MECTEC.')})
  return()=>{alive=false;if(url)URL.revokeObjectURL(url)}
 },[b,p,again])
 useEffect(()=>{
  // Fecha o manual se o acesso vencer ou for bloqueado durante a leitura.
  let alive=true
  const check=setInterval(async()=>{try{if((await api('status')).status==='active')return}catch{}if(alive)lost()},30000)
  return()=>{alive=false;clearInterval(check)}
 },[lost])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.target instanceof HTMLInputElement||e.altKey||e.ctrlKey||e.metaKey||zoom)return
   if(e.key==='ArrowRight'&&p<last)open([b,p+1])
   if(e.key==='ArrowLeft'&&p)open([b,p-1])
  }
  addEventListener('keydown',key);return()=>removeEventListener('keydown',key)
 },[b,p,last,open,zoom])
 const jump=(form:HTMLFormElement)=>{
  const n=Number(new FormData(form).get('pagina'))
  if(Number.isInteger(n)&&n>=1&&n<=last+1){if(n-1!==p)open([b,n-1])}else form.reset()
 }
 return <div className={zoom?'reader wide':'reader'}>
  <div className="bar top"><button onClick={exit}>Manuais</button><h1>{books[b]}</h1><button onClick={()=>enlarge(!zoom)}>{zoom?'Ajustar':'Ampliar'}</button></div>
  {err?<div className="empty" role="alert"><p>{err}</p><button onClick={()=>retry(again+1)}>Tentar novamente</button></div>
  :<div className="scroll" tabIndex={zoom?0:undefined} role={zoom?'region':undefined} aria-label={zoom?'Página ampliada':undefined}>
   {frame?.b===b&&frame.p===p?<div className="sheet"><img alt={books[b]+', página '+(p+1)} src={frame.url}/>
    {frame.links.map(([x,y,w,h,d]:any,i:number)=>{const style={left:x+'%',top:y+'%',width:w+'%',height:h+'%'};return typeof d==='string'?<a key={i} aria-label="Abrir o site do fabricante" style={style} href={d} target="_blank" rel="noreferrer"/>:<button key={i} aria-label={d[0]?'Ir para '+books[d[0]]+', página '+(d[1]+1):'Voltar aos manuais'} style={style} onClick={()=>d[0]?open(d):exit()}/>})}
    <em>{email} • {when(Date.now())}</em></div>:<div className="sheet blank" role="status">Abrindo página…</div>}
  </div>}
  <div className="bar bottom">
   <button disabled={!p} onClick={()=>open([b,p-1])}>Anterior</button>
   <form key={b+'-'+p} noValidate onSubmit={e=>{e.preventDefault();jump(e.currentTarget)}}><label htmlFor="pagina">Página</label><input id="pagina" name="pagina" type="number" inputMode="numeric" min={1} max={last+1} defaultValue={p+1} onFocus={e=>e.target.select()} onBlur={e=>jump(e.target.form!)}/><span>de {last+1}</span></form>
   <button disabled={p>=last} onClick={()=>open([b,p+1])}>Próxima</button>
  </div>
 </div>
}
