'use client'
import {useState} from 'react'
import {api,day,order,period,tel,time,when} from './client'
import {books} from './books'
import {makeScript} from './mail'
import {useTools} from './ui'

const states=['Pendentes','Ativos','Bloqueados','Expirados']
const one:Record<string,string>={Pendentes:'Pendente',Ativos:'Ativo',Bloqueados:'Bloqueado',Expirados:'Expirado'}
const statusOf=(u:any)=>u.status==='blocked'?'Bloqueados':u.status==='pending'?'Pendentes':u.expires>Date.now()?'Ativos':'Expirados'
const has=(s:string,q:string)=>s.toLowerCase().includes(q.trim().toLowerCase())
type Props={data:any,busy:boolean,run:(job:()=>Promise<unknown>)=>Promise<void>}

function Queue({data,busy,run}:Props){
 const {ask,copy}=useTools(),[letter,compose]=useState<any>()
 if(!data.queue.length)return null
 const label:Record<string,string>={waiting:'Aguardando envio',failed:'Falha no envio',sending:'Enviando',sent:'Código enviado',manual:'Código emitido'}
 async function issue(c:any){
  if(c.issued&&!await ask({title:'Emitir outro código para '+c.name+'?',body:'O código anterior deixa de valer.',action:'Emitir outro código'}))return
  await run(async()=>compose({id:c.id,...await api('issue',{id:c.id})}))
 }
 return <section className="block"><h2>Confirmação de e-mail <span className="count">{data.queue.length}</span></h2>
  <p className="lead">{data.automatic?'O Gmail está conectado e envia os códigos sozinho. Use o envio manual só se ele falhar.':'Prepare o e-mail e envie pelo seu aplicativo. Quando a pessoa confirmar o código, ela passa para Pendentes.'}</p>
  <ul className="rows">{data.queue.map((c:any)=><li key={c.id}>
   <div className="who"><h3>{c.name}</h3><p>{c.email}</p><p><a href={'tel:'+c.phone}>{tel(c.phone)}</a></p></div>
   <p className={c.state==='failed'?'state bad':'state'}><b>{label[c.state]}</b>{when(c.issued||c.created)}<br/>Pedido {order(c.id)}</p>
   <div className="actions">
    <button className={c.issued?undefined:'cta'} disabled={busy||c.state==='sending'} onClick={()=>issue(c)}>{c.issued?'Emitir outro código':'Preparar e-mail'}</button>
    <button className="danger" disabled={busy} onClick={async()=>{if(await ask({title:'Descartar o pedido de '+c.name+'?',body:'A pessoa precisará preencher um novo pedido.',action:'Descartar pedido',danger:true}))run(()=>api('discard',{id:c.id}))}}>Descartar</button>
   </div>
   {letter?.id===c.id&&c.state==='manual'&&<div className="letter"><p><b>Falta enviar para {letter.email}.</b> Abra o e-mail pronto e envie. Se o aplicativo não abrir, copie a mensagem.</p><div className="actions"><a className="cta" href={'mailto:'+letter.email+'?subject='+encodeURIComponent(letter.subject)+'&body='+encodeURIComponent(letter.text)}>Abrir e-mail pronto</a><button onClick={()=>copy(letter.text,'Mensagem copiada.')}>Copiar mensagem</button></div></div>}
  </li>)}</ul></section>
}

function People({data,busy,run}:Props){
 const {ask,copy,say}=useTools()
 const [filter,choose]=useState('Todos'),[query,search]=useState(''),[duration,change]=useState<Record<string,number>>({})
 const people=data.people as any[],digits=query.replace(/\D/g,'')
 const rows=people.filter(u=>(has(u.name+' '+u.email,query)||/^[+ ().0-9-]+$/.test(query)&&digits&&u.phone?.includes(digits))&&(filter==='Todos'||statusOf(u)===filter))
  .sort((a,z)=>Number(z.status==='pending')-Number(a.status==='pending'))
 const link=()=>copy(location.origin+'/?modo=visitante','Link de entrada copiado.')
 async function approve(u:any){
  const days=duration[u.id]||7,renew=statusOf(u)==='Ativos'
  if(!await ask({title:(renew?'Renovar':'Liberar')+' o acesso de '+u.name+'?',body:u.email+' poderá ler os nove manuais, incluindo senhas e acionamentos, por '+period(days)+' a partir de agora.',action:renew?'Renovar acesso':'Liberar acesso'}))return
  await run(async()=>{await api('approve',{id:u.id,days});say('Acesso de '+u.name+' liberado por '+period(days)+'.')})
 }
 async function block(u:any){
  if(!await ask({title:'Bloquear '+u.name+'?',body:'A pessoa perde o acesso aos manuais. Você pode liberar de novo quando quiser.',action:'Bloquear acesso',danger:true}))return
  await run(async()=>{await api('block',{id:u.id});say('Acesso de '+u.name+' bloqueado.')})
 }
 return <section className="block"><div className="head"><h2>Controle de acesso</h2><button onClick={link}>Copiar link de entrada</button></div>
  <div className="filters" role="group" aria-label="Filtrar por situação">{['Todos',...states].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>choose(s)}>{s} <span className="count">{s==='Todos'?people.length:people.filter(u=>statusOf(u)===s).length}</span></button>)}</div>
  <input type="search" aria-label="Buscar por nome, e-mail ou telefone" placeholder="Nome, e-mail ou telefone" value={query} onChange={e=>search(e.target.value)}/>
  {!people.length?<div className="empty"><h3>Nenhuma pessoa ainda</h3><p>Envie o link de entrada. A pessoa aparece aqui depois de confirmar o e-mail.</p></div>
  :!rows.length?<div className="empty"><p>{query?'Nenhum resultado para “'+query+'”.':'Nenhuma pessoa nesta situação.'}</p><button onClick={()=>{choose('Todos');search('')}}>Ver todos</button></div>
  :<ul className="rows">{rows.map(u=>{const s=statusOf(u);return <li key={u.id}>
   <div className="who"><h3>{u.name}</h3><p>{u.email}</p><p>{u.phone?<a href={'tel:'+u.phone}>{tel(u.phone)}</a>:'Telefone não informado'}</p></div>
   <p className={'state '+s}><b>{one[s]}</b>{s==='Ativos'?'até '+when(u.expires):s==='Expirados'?'em '+when(u.expires):'desde '+when(u.changed)}</p>
   <div className="actions">
    <select aria-label={'Prazo de acesso de '+u.name} value={duration[u.id]||7} onChange={e=>change({...duration,[u.id]:Number(e.target.value)})}>{[1,7,30].map(n=><option key={n} value={n}>{period(n)}</option>)}</select>
    <button className={s==='Pendentes'?'cta':undefined} disabled={busy} onClick={()=>approve(u)}>{s==='Ativos'?'Renovar':'Liberar'}</button>
    {s!=='Bloqueados'&&<button className="danger" disabled={busy} onClick={()=>block(u)}>Bloquear</button>}
   </div>
  </li>})}</ul>}
 </section>
}

function Gmail({data,busy,run}:Props){
 const {ask,copy}=useTools(),[config,script]=useState('')
 async function connect(){
  if(await ask({title:'Gerar a configuração do Gmail?',body:'Se já houver uma configuração, ela deixa de funcionar.',action:'Gerar configuração'}))await run(async()=>script(makeScript((await api('connect')).secret)))
 }
 async function disconnect(){
  if(await ask({title:'Desconectar o Gmail?',body:'Os códigos voltam a ser enviados à mão. Exclua também o acionador no Google Apps Script.',action:'Desconectar Gmail',danger:true}))await run(async()=>{await api('disconnect');script('')})
 }
 return <details className="block"><summary>Envio automático pelo Gmail<span>{data.automatic?'Conectado':data.connected?'Configurado, sem sinal':'Desligado'}</span></summary>
  <p>Faça no computador, com a conta Google da MECTEC:</p>
  <ol><li>Gere a configuração e copie o código inteiro.</li><li>Cole em um <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">novo projeto do Google Apps Script</a> e salve.</li><li>Execute a função <b>instalar</b> e autorize o envio e a conexão com esta central.</li></ol>
  <p>A rotina procura pedidos a cada minuto. O código é privado: não compartilhe o projeto.</p>
  <div className="actions"><button disabled={busy} onClick={connect}>Gerar configuração</button>{config&&<button onClick={()=>copy(config,'Configuração copiada.')}>Copiar configuração</button>}{data.connected&&<button className="danger" disabled={busy} onClick={disconnect}>Desconectar Gmail</button>}</div>
  {config&&<textarea readOnly rows={7} aria-label="Configuração privada para o Google Apps Script" value={config} onFocus={e=>e.target.select()}/>}
 </details>
}

export function PeopleTab(props:Props){return <><Queue {...props}/><People {...props}/><Gmail {...props}/></>}

export function History({events}:{events:any[]}){
 const [query,search]=useState('')
 const shown=events.filter(e=>has(e.email+' '+books[e.book]+' '+e.label,query))
 const days:{name:string,items:any[]}[]=[]
 for(const e of shown){const name=day(e.at);if(days.at(-1)?.name!==name)days.push({name,items:[]});days.at(-1)!.items.push(e)}
 return <section className="block"><div className="head"><h2>Histórico</h2><input type="search" aria-label="Filtrar por e-mail, manual ou ação" placeholder="E-mail, manual ou ação" value={query} onChange={e=>search(e.target.value)}/></div>
  <p className="lead">Últimos 300 registros, no horário de Brasília. Consultas ao mesmo manual são agrupadas por um minuto. O registro mostra que a página foi pedida, não que foi lida.</p>
  {days.map((d,i)=><section className="group" key={i}><h3>{d.name}</h3><ul className="log">{d.items.map((e,j)=><li key={j}><time>{time(e.at)}</time><b>{e.book?books[e.book]:e.label}</b><span>{e.email}</span></li>)}</ul></section>)}
  {!shown.length&&<div className="empty"><p>{query?'Nenhum registro com “'+query+'”.':'Nenhum registro ainda.'}</p>{query&&<button onClick={()=>search('')}>Limpar filtro</button>}</div>}
 </section>
}
