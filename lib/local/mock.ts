import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../../app/chatgpt-auth'
import {lengths} from '../../app/books'
import {seed} from './seed.mjs'

// Substituto em memória da API. Só roda em desenvolvimento e zera ao reiniciar o servidor.
type Person={id:string,email:string,name:string,phone:string|null,status:string,expires:number,changed:number}
type Challenge={id:string,email:string,name:string,phone:string,created:number,issued:number,attempts:number,state:string,code?:string}
type Event={uid:string,email:string,label:string,book:number,at:number}

const start=seed(Date.now())
const people=new Map<string,Person>(start.people.map((p:Person)=>[p.id,p]))
const challenges=new Map<string,Challenge>(start.challenges.map((c:Challenge)=>[c.id,c]))
const events:Event[]=[...start.events]
const sessions=new Map<string,string>()
let connected=false

const day=86400000
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string)=>json({error},400)
const denied=()=>json({error:'Sem autorização para esta ação.'},403)

function session(value:string){
 const res=json({ok:true})
 res.headers.set('Set-Cookie','__Host-mectec='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?86400:0))
 return res
}
function contact(name:unknown,phone:unknown){
 if(typeof name!=='string'||name.trim().length<2||name.length>100)return {error:'Informe seu nome completo.'}
 const raw=typeof phone==='string'?phone:'',digits=raw.replace(/\D/g,'')
 if(!(raw.startsWith('+')?/^[1-9]\d{7,14}$/:/^[1-9]\d{9,10}$/).test(digits))return {error:'Use DDD e número ou inclua o código do país com +.'}
 return {name:name.trim(),phone:(raw.startsWith('+')?'+':'')+digits}
}
function issue(c:Challenge,state:string){
 c.code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0')
 c.issued=Date.now();c.attempts=0;c.state=state
 return {email:c.email,subject:'Seu código de acesso • INOVA + MECTEC',text:'Seu código é '+c.code+'. Válido por 10 minutos. Mensagem de teste.'}
}

export async function mock(r:Request):Promise<Response>{
 const origin=r.headers.get('origin')
 if(r.headers.get('x-central')!=='1'||r.headers.get('sec-fetch-site')==='cross-site'||origin&&origin!==new URL(r.url).origin)return denied()
 const visiting=r.headers.get('x-visitor')==='1'
 const user=visiting?null:await getChatGPTUser()
 const admin=!!user
 const body=await r.json() as any,{op,id}=body,now=Date.now()
 const token=r.headers.get('cookie')?.match(/(?:^|; *)__Host-mectec=([a-f0-9-]{36})(?:;|$)/)?.[1]||''
 const c=typeof id==='string'?challenges.get(id):undefined
 const log=(p:{id:string,email:string},label:string,book=0)=>events.unshift({uid:p.id,email:p.email,label,book,at:now})

 if(op==='logout'){sessions.delete(token);return session('')}
 if(op==='connect'||op==='disconnect'){
  if(!admin)return denied()
  connected=op==='connect'
  return json(connected?{secret:'mock-'+crypto.randomUUID()}:{ok:true})
 }
 if(op==='start'){
  const email=String(body.account||'').trim().toLowerCase(),who=contact(body.name,body.phone)
  if(body.consent!==true)return denied()
  if(!/^[a-z0-9_+.-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email))return fail('Confira seu e-mail.')
  if(who.error)return fail(who.error)
  const ticket=crypto.randomUUID()
  challenges.set(ticket,{id:ticket,email,name:who.name!,phone:who.phone!,created:now,issued:0,attempts:0,state:'waiting'})
  return json({id:ticket,email,auto:false,until:now+day})
 }
 if(op==='cancel'){if(c)c.state='closed';return json({ok:true})}
 if(op==='progress'){
  const state=!c||c.state==='closed'?'closed':c.attempts>=5?'locked':c.issued&&c.issued<=now-600000?'expired':c.state
  return json({state,issued:c?.issued||0,auto:false})
 }
 if(op==='inbox'){
  if(!c||c.state==='closed'||c.attempts>=5)return fail('Pedido encerrado. Faça um novo pedido.')
  if(!c.code||c.issued<=now-600000)issue(c,'sent')
  return json({email:c.email,code:c.code})
 }
 if(op==='issue'||op==='discard'){
  if(!admin||!c)return denied()
  if(op==='discard'){c.state='closed';return json({ok:true})}
  if(c.state==='closed')return fail('Pedido encerrado. Atualize o painel.')
  return json(issue(c,'manual'))
 }
 if(op==='verify'){
  if(!c||!['manual','sent'].includes(c.state)||c.issued<=now-600000||c.attempts>=5||(c.attempts++,c.code!==body.code))
   return fail('Código incorreto, ainda não emitido ou vencido. Confira o e-mail ou peça outro código.')
  c.state='closed'
  const uid='mail:'+c.email,old=people.get(uid)
  if(!old||old.status==='active'&&old.expires<=now)people.set(uid,{id:uid,email:c.email,name:c.name,phone:c.phone,status:'pending',expires:0,changed:now})
  log({id:uid,email:c.email},'Solicitação confirmada')
  const value=crypto.randomUUID();sessions.set(value,uid)
  return session(value)
 }

 const uid=admin?user!.userId:sessions.get(token)
 if(!uid)return op==='status'?json({status:'guest'}):denied()
 const me=people.get(uid),email=admin?user!.email:uid.slice(5)
 const valid=admin||!!me&&me.status==='active'&&me.expires>now
 if(op==='request'){
  if(admin||me&&(me.status!=='active'||me.expires>now))return denied()
  const who=contact(body.name,body.phone)
  if(who.error)return fail(who.error)
  people.set(uid,{id:uid,email,name:who.name!,phone:who.phone!,status:'pending',expires:0,changed:now})
  log({id:uid,email},'Solicitação')
 }else if(op==='approve'||op==='block'){
  const target=people.get(id)
  if(!admin||!target||op==='approve'&&![1,7,30].includes(body.days))return denied()
  target.status=op==='approve'?'active':'blocked'
  target.expires=op==='approve'?now+body.days*day:0
  target.changed=now
  log(target,op==='approve'?'Liberação por '+body.days+(body.days===1?' dia':' dias'):'Bloqueio')
 }else if(op==='read'){
  const {b,p}=body
  if(!valid||!Number.isInteger(b)||!Number.isInteger(p)||b<1||b>=lengths.length||p<0||p>=lengths[b])return denied()
  if(!events.some(e=>e.uid===uid&&e.book===b&&e.at>now-60000))log({id:uid,email},'Consulta',b)
  // Mesma chave do serviço, para abrir os manuais importados com "npm run manuais".
  const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode((env as any).DOC_KEY||'mock'),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return json({key:Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(b+'-'+p))))})
 }else if(op!=='status')return denied()

 const mine=people.get(uid)
 const data:any={email,visitor:!admin,profile:mine?{name:mine.name,phone:mine.phone}:null,admin,
  status:admin||mine?.status==='active'&&mine.expires>now?'active':mine?.status==='active'?'expired':mine?.status||'new',expires:mine?.expires||0}
 if(admin)Object.assign(data,{
  connected,automatic:false,
  queue:[...challenges.values()].filter(x=>x.state!=='closed').sort((a,z)=>z.created-a.created).map(({code:_code,...x})=>x),
  people:[...people.values()].sort((a,z)=>z.changed-a.changed),
  events:events.slice(0,300),
 })
 return json(data)
}
