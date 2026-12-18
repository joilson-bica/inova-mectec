'use client'
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react'
import {api,order} from './client'
import {Field,Stages} from './ui'
import {Index} from './library'
import {TestAccess,TestInbox} from '../lib/local/panel'

// A API devolve uma mensagem por vez; esta função encontra o campo a que ela se refere.
const fieldOf=(m:string)=>/seu e-mail|conta usada/i.test(m)?'email':/nome/i.test(m)?'name':/DDD/i.test(m)?'phone':''

function ContactForm({send,submit,account,profile}:{send:(f:Record<string,string>)=>Promise<void>,submit:string,account?:string,profile?:{name:string,phone:string}|null}){
 const form=useRef<HTMLFormElement>(null),[err,error]=useState(''),[busy,wait]=useState(false)
 const at=fieldOf(err)
 useEffect(()=>{if(at)form.current?.querySelector<HTMLInputElement>('[name='+at+']')?.focus()},[err,at])
 async function go(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const f=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
  wait(true);error('')
  try{await send(f)}catch(x:any){error(x.message)}finally{wait(false)}
 }
 return <form ref={form} onSubmit={go}>
  <Field label="Nome completo" name="name" required minLength={2} maxLength={100} autoComplete="name" defaultValue={profile?.name||''} error={at==='name'?err:''}/>
  {account?<Field label="E-mail da conta" name="email" type="email" value={account} readOnly hint="Para usar outro e-mail, saia e entre com a outra conta." error={at==='email'?err:''}/>
  :<Field label="E-mail" name="email" type="email" required maxLength={200} autoComplete="email" placeholder="voce@empresa.com" hint="O código de acesso chega neste endereço." error={at==='email'?err:''}/>}
  <Field label="Telefone com DDD" name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="(53) 99999-9999" defaultValue={profile?.phone||''} hint="Usado só para contato. Fora do Brasil, comece com + e o código do país." error={at==='phone'?err:''}/>
  {err&&!at&&<p role="alert" className="error">{err}</p>}
  <button className="cta full" aria-disabled={busy}>{busy?'Enviando…':submit}</button>
  <p className="hint">A MECTEC registra seu e-mail, o manual, a data e a hora de cada consulta. As páginas exibem seu e-mail.</p>
 </form>
}

const text:Record<string,string>={
 waiting:'Seu pedido chegou à MECTEC, que ainda vai enviar o código. Nenhum e-mail saiu até agora.',
 auto:'Seu pedido foi registrado. O código sai por e-mail em instantes.',
 sending:'Enviando o código para o seu e-mail…',
 manual:'A MECTEC preparou o e-mail com o código. Confira a caixa de entrada e o spam.',
 sent:'Código enviado. Confira a caixa de entrada e o spam.',
 failed:'O e-mail não pôde ser enviado. Peça à MECTEC para reenviar o código.',
 locked:'O código foi digitado errado cinco vezes e deixou de valer.',
 expired:'O código venceu. Ele vale por 10 minutos depois de emitido.',
 closed:'Este pedido foi encerrado. Faça um novo pedido para continuar.',
}
const title:Record<string,string>={waiting:'Pedido registrado',sending:'Pedido registrado',locked:'Peça outro código',expired:'Peça outro código',closed:'Pedido encerrado'}

function Ticket({ticket,forget,done}:{ticket:any,forget:()=>void,done:()=>Promise<void>}){
 const [progress,update]=useState<any>(),[err,error]=useState(''),[busy,wait]=useState(false),[tick,refresh]=useState(0)
 useEffect(()=>{
  let live=true
  const sync=async()=>{if(document.hidden)return;try{const r=await api('progress',{id:ticket.id});if(live)update(r)}catch{}}
  sync();const t=setInterval(sync,6000);document.addEventListener('visibilitychange',sync)
  return()=>{live=false;clearInterval(t);document.removeEventListener('visibilitychange',sync)}
 },[ticket.id,tick])
 const state=progress?.state as string|undefined
 const over=['locked','expired','closed'].includes(state||''),waiting=state==='waiting'||state==='sending'
 async function cancel(){error('');try{await api('cancel',{id:ticket.id});forget()}catch(e:any){error(e.message)}}
 async function verify(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const field=e.currentTarget.elements.namedItem('code') as HTMLInputElement
  wait(true);error('')
  try{await api('verify',{id:ticket.id,code:field.value.trim()});forget();await done()}
  catch(x:any){error(x.message);refresh(n=>n+1);field.focus();field.select()}finally{wait(false)}
 }
 return <>
  <Stages at={1}/>
  <h1>{title[state||'']||'Digite o código'}</h1>
  <p className="notice" role="status">{state?text[state==='waiting'&&progress.auto?'auto':state]:'Consultando o pedido…'}</p>
  <dl className="facts"><div><dt>E-mail</dt><dd>{ticket.email}</dd></div><div><dt>Pedido</dt><dd>{order(ticket.id)}</dd></div></dl>
  {over?<button className="cta full" onClick={cancel}>Fazer novo pedido</button>:<>
   {waiting?<p>O campo para digitar o código aparece aqui. Você pode fechar esta página: o pedido fica salvo neste navegador por 24 horas.</p>
   :<form onSubmit={verify}>
    <Field label="Código de seis dígitos" name="code" className="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" title="Seis números" required maxLength={6} hint="Use o código mais recente. Ele vale por 10 minutos." error={err}/>
    <button className="cta full" aria-disabled={busy}>{busy?'Confirmando…':'Confirmar código'}</button>
   </form>}
   <button className="quiet" onClick={cancel}>Corrigir dados e pedir de novo</button>
  </>}
  {err&&(over||waiting)&&<p role="alert" className="error">{err}</p>}
  {import.meta.env.DEV&&!over&&<TestInbox id={ticket.id} opened={()=>refresh(n=>n+1)}/>}
 </>
}

export function Guest({refresh}:{refresh:()=>Promise<void>}){
 const [ticket,remember]=useState<any>()
 useEffect(()=>{try{const t=JSON.parse(localStorage.getItem('pedido')||'null');if(t?.until>Date.now())remember(t);else localStorage.removeItem('pedido')}catch{}},[])
 const forget=()=>{remember(undefined);try{localStorage.removeItem('pedido')}catch{}}
 return <div className="entry">
  <section className="sheetlike">{ticket?<Ticket key={ticket.id} ticket={ticket} forget={forget} done={refresh}/>:<>
   <Stages at={0}/>
   <h1>Peça acesso aos manuais</h1>
   <p>Faça o pedido no aparelho de quem vai ler. Depois de confirmar o e-mail, a MECTEC libera o acesso.</p>
   <ContactForm submit="Pedir código por e-mail" send={async f=>{
    const info=await api('start',{account:f.email,name:f.name,phone:f.phone,consent:true})
    remember(info);try{localStorage.setItem('pedido',JSON.stringify(info))}catch{}
   }}/></>}
  </section>
  <aside className="contents"><h2>O que há na central</h2><p className="lead">A leitura abre aqui mesmo, depois da liberação.</p><Index/>{import.meta.env.DEV&&<TestAccess/>}</aside>
 </div>
}

/** Pessoa identificada, mas sem acesso ativo. */
export function Waiting({data,exit,busy,refresh,set}:{data:any,exit:ReactNode,busy:boolean,refresh:()=>void,set:(d:any)=>void}){
 const asks=['new','expired'].includes(data.status)
 return <section className="sheetlike single">
  {data.status==='pending'&&<Stages at={2}/>}
  <h1>{({pending:'Aguardando liberação',blocked:'Acesso bloqueado',expired:'Seu acesso venceu',new:'Peça acesso aos manuais'} as Record<string,string>)[data.status]}</h1>
  {asks?<>
   <p>{data.status==='expired'?'Confira seus dados e envie um novo pedido à MECTEC.':'Preencha seus dados para a MECTEC avaliar o pedido.'}</p>
   <ContactForm account={data.email} profile={data.profile} submit="Pedir acesso aos manuais" send={async f=>set(await api('request',{name:f.name,phone:f.phone,account:data.email,consent:true}))}/>
  </>:<>
   <p role="status">{data.status==='pending'?'Seu e-mail foi confirmado. Assim que a MECTEC liberar, os manuais aparecem nesta tela.':'Fale com o responsável da MECTEC para rever seu acesso.'}</p>
   <dl className="facts"><div><dt>E-mail</dt><dd>{data.email}</dd></div></dl>
   <button disabled={busy} onClick={refresh}>{busy?'Consultando…':'Consultar agora'}</button>
  </>}
  {exit&&<div>{exit}</div>}
 </section>
}
