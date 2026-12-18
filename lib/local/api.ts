import {env} from 'cloudflare:workers'
import {central} from '../../app/api/central'
import {mock} from './mock'

// Uma falha no banco liga o mock até o servidor reiniciar, para não misturar dados dos dois.
let failed=(import.meta.env as any).VITE_CENTRAL_MOCK==='1'

const tag=(res:Response,mode:'local'|'mock')=>{res.headers.set('X-Central-Mode',mode);return res}

export async function local(r:Request):Promise<Response>{
 if(failed)return tag(await mock(r),'mock')
 const copy=r.clone() as Request
 try{
  const res=await inbox(r.clone() as Request)||await central(r)
  if(res.status<500)return tag(res,'local')
  console.warn('[central] Serviço local respondeu '+res.status+'. Usando o mock.')
 }catch(e){
  console.warn('[central] Falha no banco local. Usando o mock.',e)
 }
 failed=true
 return tag(await mock(copy),'mock')
}

/** Caixa de entrada simulada: faz o papel do Gmail e devolve a mensagem do pedido. */
async function inbox(r:Request){
 const {op,id}=await r.json() as any
 if(op!=='inbox')return null
 if(r.headers.get('x-central')!=='1'||typeof id!=='string')return Response.json({error:'Pedido inválido.'},{status:400})
 const settings=env as any,now=Date.now()
 if(!settings.DB||!settings.DOC_KEY)return new Response(null,{status:503})
 const c=await settings.DB.prepare("UPDATE challenges SET issued=CASE WHEN issued>? THEN issued ELSE ? END,state=CASE WHEN state='manual' THEN 'manual' ELSE 'sent' END WHERE id=? AND state!='closed' AND attempts<5 RETURNING *").bind(now-600000,now,id).first()
 if(!c)return Response.json({error:'Pedido encerrado. Faça um novo pedido.'},{status:400})
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(settings.DOC_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sign=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('otp:'+c.id+':'+c.issued)))
 const hex=[...sign].map(n=>n.toString(16).padStart(2,'0')).join('')
 return Response.json({email:c.email,code:String(parseInt(hex.slice(0,12),16)%1000000).padStart(6,'0')})
}
