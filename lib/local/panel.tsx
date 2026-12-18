'use client'
// Elementos que só aparecem em desenvolvimento.
import {useEffect,useState} from 'react'
import {api} from '../../app/client'

export function LocalBanner(){
 const [mode,set]=useState<string>()
 useEffect(()=>{const f=(e:Event)=>set((e as CustomEvent).detail);addEventListener('central-mode',f);return()=>removeEventListener('central-mode',f)},[])
 return <p className="local">Ambiente de teste, com dados fictícios.{mode==='mock'&&' Banco indisponível: usando o mock em memória.'}</p>
}

export function TestInbox({id,opened}:{id:string,opened:()=>void}){
 const [mail,set]=useState<{email:string,code:string}>(),[err,error]=useState('')
 return <aside className="inbox"><h2>Caixa de entrada de teste</h2>
  {mail?<p>Para {mail.email}: seu código é <b>{mail.code}</b>.</p>:<p>Nenhum e-mail sai deste computador. Abra aqui a mensagem que a pessoa receberia.</p>}
  {err&&<p role="alert" className="error">{err}</p>}
  <button onClick={async()=>{error('');try{set(await api('inbox',{id}));opened()}catch(e:any){error(e.message)}}}>{mail?'Abrir de novo':'Abrir e-mail de teste'}</button>
 </aside>
}

/** Abre a biblioteca com a conta de teste, sem passar pelo pedido de acesso. */
export function TestAccess(){
 return <div className="inbox"><h2>Ler agora, no ambiente de teste</h2><p>Entra com a conta de teste e pula o pedido de acesso.</p><a className="cta" href="/signin-with-chatgpt?return_to=%2F%3Fmodo%3Dmanuais">Abrir os manuais</a></div>
}
