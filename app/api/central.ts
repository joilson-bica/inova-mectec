import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../chatgpt-auth'
import {lengths} from '../books'
const send=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
export async function central(r:Request):Promise<Response>{
 const u=r.headers.get('x-visitor')==='1'?null:await getChatGPTUser()

 if(r.headers.get('origin')&&r.headers.get('origin')!=='https://central.example.invalid'&&r.headers.get('origin')!==new URL(r.url).origin)return send({},403)
 if(r.headers.get('next-action')||r.headers.get('x-central')!=='1'||r.headers.get('sec-fetch-site')==='cross-site')return send({},403)
 const db=env.DB,settings=env as any
 if(!db||!settings.ADMIN_EMAIL||!settings.DOC_KEY)return send({error:'Configuração do serviço pendente.'},503)
 const sql=(s:string,...v:any[])=>v.length?db.prepare(s).bind(...v):db.prepare(s)
 const body=await r.json() as any
 const {op,id,days,b,p,consent,name,phone,account,code}=body
 const now=Date.now(),admin=!!u&&u.email.trim().toLowerCase()===settings.ADMIN_EMAIL.toLowerCase()
 const denied=()=>send({error:'Sem autorização para esta ação.'},403)
 const fail=(error:string)=>send({error},400)
 const event=(key:string,e:string,label:string,book=0)=>sql('INSERT INTO events (uid,email,label,book,at) VALUES(?,?,?,?,?)',key,e,label,book,now)
 const mac=async(text:string)=>{
  const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(settings.DOC_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('')
 }
 const pin=async(c:any)=>String(parseInt((await mac('otp:'+c.id+':'+c.issued)).slice(0,12),16)%1000000).padStart(6,'0')
 const cookie='__Host-mectec'
 const token=r.headers.get('cookie')?.match(/(?:^|; *)__Host-mectec=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const session=async(value:string)=>{
  const res=send({ok:true})
  res.headers.set('Set-Cookie',cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?86400:0))
  return res
 }
 if(op==='logout'){
  if(token)await sql('DELETE FROM sessions WHERE token=?',await mac('session:'+token)).run()
  return session('')
 }
 const message=async(c:any)=>({email:c.email,subject:'Seu código de acesso • INOVA + MECTEC',text:'Seu código é '+await pin(c)+'. Digite-o na Central de manuais no navegador em que fez o pedido. Válido por 10 minutos após a emissão. Nunca compartilhe o código. Se não fez o pedido, ignore esta mensagem.'})
 const config=await sql('SELECT * FROM mailer WHERE id=1').first<any>()
 const automatic=!!config&&config.last>now-240000
 if(op==='connect'||op==='disconnect'){
  if(!admin)return denied()
  if(op==='disconnect'){await sql('DELETE FROM mailer').run();return send({ok:true})}
  const secret=crypto.randomUUID()+crypto.randomUUID()
  await sql('INSERT OR REPLACE INTO mailer(id,digest,last) VALUES(1,?,0)',await mac('mail:'+secret)).run()
  return send({secret})
 }
 if(op==='pull'||op==='receipt'){
  if(!config||typeof body.secret!=='string'||await mac('mail:'+body.secret)!==config.digest)return denied()
  if(op==='receipt'){
   await sql("UPDATE challenges SET state=? WHERE id=? AND issued=? AND state='sending'",body.ok===true?'sent':'failed',id,body.issued).run()
   return send({ok:true})
  }
  await sql("UPDATE challenges SET state='failed' WHERE state='sending' AND issued<?",now-120000).run()
  await sql('UPDATE mailer SET last=? WHERE id=1',now).run()
  const c=await sql("UPDATE challenges SET state='sending',issued=? WHERE id=(SELECT id FROM challenges WHERE state='waiting' AND created>? ORDER BY created LIMIT 1) AND (SELECT COUNT(*) FROM challenges WHERE state='sent' AND issued>?)<80 RETURNING *",now,now-900000,now-86400000).first<any>()
  return send(c?{...await message(c),id:c.id,issued:c.issued}:{})
 }

 if(op==='start'){
  if(typeof account!=='string'||consent!==true)return denied()
  const email=account.trim().toLowerCase()
  if(email.length>200||!/^[a-z0-9_+.-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)||email.includes('..'))return fail('Confira seu e-mail.')
  if(typeof name!=='string'||name.trim().length<2||name.length>100||!/[\p{L}]/u.test(name)||/[\p{C}]/u.test(name))return send({error:'Informe seu nome completo.'},400)
  if(typeof phone!=='string'||phone.length>30||!/^\+?[0-9 ().-]+$/.test(phone))return send({error:'Confira o telefone com DDD.'},400)
  const digits=phone.replace(/\D/g,'')
  if(!(phone.startsWith('+')?/^[1-9]\d{7,14}$/:/^[1-9]\d{9,10}$/).test(digits)||/^(\d)\1+$/.test(digits))return send({error:'Use DDD e número ou inclua o código do país com +.'},400)
  const tel=phone.startsWith('+')?'+'+digits:digits
  const ticket=crypto.randomUUID()
  await db.batch([sql('DELETE FROM challenges WHERE created<?',now-86400000),sql('DELETE FROM sessions WHERE expires<=?',now)])
  const created=await sql("INSERT INTO challenges(id,email,name,phone,created,issued,attempts,state) SELECT ?,?,?,?,?,0,0,'waiting' WHERE NOT EXISTS(SELECT 1 FROM challenges WHERE email=? AND created>?) AND (SELECT COUNT(*) FROM challenges WHERE email=? AND created>?)<5 AND (SELECT COUNT(*) FROM challenges WHERE created>?)<60",ticket,email,name.trim(),tel,now,email,now-60000,email,now-3600000,now-3600000).run()
  if(!created.meta.changes)return fail('Limite de pedidos. Aguarde ao menos um minuto antes de tentar novamente.')
  return send({id:ticket,email,auto:automatic,until:now+86400000})
 }
 if(op==='cancel'||op==='progress'){
  if(typeof id!=='string'||id.length!==36)return denied()
  if(op==='cancel'){
   await sql("UPDATE challenges SET state='closed',name='',phone='' WHERE id=? AND state!='closed'",id).run()
   return send({ok:true})
  }
  const c=await sql('SELECT state,issued,attempts,created FROM challenges WHERE id=?',id).first<any>()
  const state=!c||c.created<=now-86400000||c.state==='closed'?'closed':c.attempts>=5?'locked':c.issued&&c.issued<=now-600000?'expired':c.state
  return send({state,issued:c?.issued||0,auto:automatic})
 }
 if(op==='issue'||op==='discard'){
  if(!admin||typeof id!=='string')return denied()
  if(op==='discard'){await sql("UPDATE challenges SET state='closed' WHERE id=?",id).run();return send({ok:true})}
  const c=await sql("UPDATE challenges SET state='manual',issued=?,attempts=0 WHERE id=? AND created>? AND state IN ('waiting','manual','sent','failed') RETURNING *",now,id,now-86400000).first<any>()
  if(!c)return fail('Pedido encerrado. Atualize o painel.')
  return send(await message(c))
 }
 if(op==='verify'){
  const invalid=()=>fail('Código incorreto, ainda não emitido ou vencido. Confira o e-mail ou peça outro código.')
  if(typeof id!=='string'||typeof code!=='string'||!/^\d{6}$/.test(code))return invalid()
  const c=await sql("UPDATE challenges SET attempts=attempts+1 WHERE id=? AND state IN ('manual','sent') AND issued>? AND attempts<5 RETURNING *",id,now-600000).first<any>()
  if(!c||code!==await pin(c))return invalid()
  const used=await sql("UPDATE challenges SET state='closed' WHERE id=? AND issued=? AND state IN ('sent','manual')",id,c.issued).run()
  if(!used.meta.changes)return invalid()
  const uid='mail:'+c.email
  const existing=await sql('SELECT * FROM people WHERE id=?',uid).first<any>()
  const fresh=!existing||existing.status==='active'&&existing.expires<=now
  const value=crypto.randomUUID()
  await db.batch([
   sql("INSERT INTO people(id,email,name,status,expires,changed,phone) VALUES(?,?,?,'pending',0,?,?) ON CONFLICT(id) DO UPDATE SET status='pending',changed=excluded.changed,name=excluded.name,phone=excluded.phone WHERE status='active' AND expires<=?",uid,c.email,c.name,now,c.phone,now),
   event(uid,c.email,fresh?'Solicitação confirmada':'E-mail confirmado'),
   sql('INSERT INTO sessions(token,uid,expires) VALUES(?,?,?)',await mac('session:'+value),uid,now+86400000)
  ])
  return session(value)
 }
 const visitor=!admin&&token?await sql('SELECT uid FROM sessions WHERE token=? AND expires>?',await mac('session:'+token),now).first<any>():null
 if(!visitor&&!admin&&(!u||!await sql('SELECT id FROM people WHERE id=?',u.userId).first()))return op==='status'?send({status:'guest'}):denied()
 const uid=visitor?.uid||u!.userId,email=visitor?uid.slice(5):u!.email.trim().toLowerCase()
 const get=()=>sql('SELECT * FROM people WHERE id=?',uid).first<any>()
 let me=await get()
 const valid=()=>admin||!!(me&&me.email===email&&me.status==='active'&&me.expires>now)
 if(op==='request'){
  if(admin||visitor&&!me||consent!==true||me&&(me.status!=='active'||me.expires>now))return denied()
  if(account!==email||!email)return send({error:'Confira a conta usada para entrar e recarregue a página.'},400)
  if(typeof name!=='string'||name.trim().length<2||name.length>100||!/[\p{L}]/u.test(name)||/[\p{C}]/u.test(name))return send({error:'Informe seu nome completo.'},400)
  if(typeof phone!=='string'||phone.length>30||!/^\+?[0-9 ().-]+$/.test(phone))return send({error:'Confira o telefone com DDD.'},400)
  const digits=phone.replace(/\D/g,'')
  if(!(phone.startsWith('+')?/^[1-9]\d{7,14}$/:/^[1-9]\d{9,10}$/).test(digits)||/^(\d)\1+$/.test(digits))return send({error:'Use DDD e número ou inclua o código do país com +.'},400)
  const tel=phone.startsWith('+')?'+'+digits:digits
  await db.batch([sql("INSERT INTO people(id,email,name,status,expires,changed,phone) VALUES(?,?,?,'pending',0,?,?) ON CONFLICT(id) DO UPDATE SET status='pending',changed=?,email=excluded.email,name=excluded.name,phone=excluded.phone WHERE status='active' AND expires<=?",uid,email,name.trim(),now,tel,now,now),event(uid,email,'Solicitação')])
  me=await get()
 }else if(op==='approve'||op==='block'){
  if(!admin||typeof id!=='string'||id===uid)return denied()
  const target=await sql('SELECT * FROM people WHERE id=?',id).first<any>()
  if(!target||op==='approve'&&![1,7,30].includes(days))return denied()
  const ok=op==='approve'
  await db.batch([sql('UPDATE people SET status=?,expires=?,changed=? WHERE id=?',ok?'active':'blocked',ok?now+days*86400000:0,now,id),event(id,target.email,ok?'Liberação por '+days+(days===1?' dia':' dias'):'Bloqueio')])
 }else if(op==='read'){
  if(!valid()||!Number.isInteger(b)||!Number.isInteger(p)||b<1||b>=lengths.length||p<0||p>=lengths[b])return denied()
  const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(settings.DOC_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const sign=await crypto.subtle.sign('HMAC',key,enc.encode(b+'-'+p))
  await sql("INSERT INTO events(uid,email,label,book,at) SELECT ?,?,'Consulta',?,? WHERE NOT EXISTS(SELECT 1 FROM events WHERE uid=? AND book=? AND at>? AND label='Consulta')",uid,email,b,now,uid,b,now-60000).run()
  return send({key:Array.from(new Uint8Array(sign))})
 }else if(op!=='status')return denied()
 const data:any={email,visitor:!!visitor,profile:me?{name:me.name,phone:me.phone}:null,admin,status:valid()?'active':me?.status==='active'?'expired':me?.status||'new',expires:me?.expires||0}
 if(admin){
  data.connected=!!config
  data.automatic=automatic
  data.queue=(await sql("SELECT id,name,email,phone,created,issued,state FROM challenges WHERE state!='closed' AND created>? ORDER BY created DESC LIMIT 100",now-86400000).all()).results
  data.people=(await sql('SELECT * FROM people ORDER BY changed DESC').all()).results
  data.events=(await sql('SELECT email,label,book,at FROM events ORDER BY id DESC LIMIT 300').all()).results
 }
 return send(data)
}
