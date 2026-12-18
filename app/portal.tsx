'use client'
import {useCallback,useEffect,useState} from 'react'
import {api,when} from './client'
import {History,PeopleTab} from './admin'
import {Guest,Waiting} from './visitor'
import {Tools,useTools} from './ui'
import Library from './library'
import Reader from './reader'

type Props={manager:boolean,start?:string}
export default function Portal(props:Props){return <Tools><Central {...props}/></Tools>}

function Central({manager,start=''}:Props){
 const {say}=useTools()
 const [data,set]=useState<any>(),[tab,show]=useState(start),[err,error]=useState(''),[busy,wait]=useState(false),[loc,open]=useState<number[]>([0,0])
 const [b,p]=loc
 const run=useCallback(async(job?:()=>Promise<unknown>)=>{
  wait(true);error('')
  try{await job?.();set(await api('status'))}catch(e:any){error(e.message)}finally{wait(false)}
 },[])
 const refresh=useCallback(()=>run(),[run])
 const leave=useCallback(()=>{show('Manuais');open([0,0]);refresh()},[refresh])
 const lost=useCallback(()=>{open([0,0]);set(undefined);refresh()},[refresh])
 useEffect(()=>{refresh()},[refresh])
 useEffect(()=>{
  if(b||busy||(!data?.admin&&data?.status!=='pending'))return
  let live=true
  const tick=async()=>{if(document.hidden)return;try{const fresh=await api('status');if(live)set(fresh)}catch{}}
  const timer=setInterval(tick,12000);document.addEventListener('visibilitychange',tick)
  return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
 },[b,busy,data?.admin,data?.status,data])

 const alert=err&&<div className="failure" role="alert"><p>{err}</p><button disabled={busy} onClick={refresh}>Tentar novamente</button></div>
 if(!data)return alert||<p role="status">Carregando a central…</p>
 if(manager&&!data.admin)return <section className="sheetlike single"><h1>Conta sem permissão de gestão</h1><p>Toque em Sair e entre com a conta autorizada da MECTEC.</p></section>
 if(data.status==='guest')return <>{alert}<Guest refresh={refresh}/></>
 const exit=data.visitor&&<button className="quiet" onClick={async()=>{try{await api('logout');try{localStorage.removeItem('pedido')}catch{}location.reload()}catch{say('Não foi possível sair. Tente novamente.')}}}>Sair</button>
 if(data.status!=='active')return <>{alert}<Waiting data={data} exit={exit} busy={busy} refresh={refresh} set={set}/></>
 if(b)return <Reader b={b} p={p} email={data.email} open={open} exit={leave} lost={lost}/>

 const pending=data.admin?data.queue.filter((c:any)=>!c.issued||c.state==='failed').length+data.people.filter((u:any)=>u.status==='pending').length:0
 const current=tab||(data.admin?'Pessoas':'Manuais')
 return <>
  <div className="title"><div><h1>Central de manuais</h1><p>{data.email}{!data.admin&&' · acesso até '+when(data.expires)}</p></div>{data.admin?<button disabled={busy} onClick={refresh}>Atualizar</button>:exit}</div>
  {alert}
  {data.admin&&<nav className="tabs" aria-label="Painel">{['Pessoas','Histórico','Manuais'].map(t=><button key={t} aria-current={current===t?'page':undefined} onClick={()=>show(t)}>{t}{t==='Pessoas'&&pending>0&&<span className="count alert">{pending}<span className="sr"> para resolver</span></span>}</button>)}</nav>}
  {current==='Pessoas'&&<PeopleTab data={data} busy={busy} run={run}/>}
  {current==='Histórico'&&<History events={data.events}/>}
  {current==='Manuais'&&<Library open={n=>open([n,0])}/>}
 </>
}
