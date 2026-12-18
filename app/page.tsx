import {getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath} from './chatgpt-auth'
import Portal from './portal'
import Demo from './demo'
import Shell from './shell'
export const dynamic='force-dynamic'
export default async function Page({searchParams}:{searchParams:Promise<{modo?:string}>}){
 const user=await getChatGPTUser()
 const modo=(await searchParams)?.modo
 const gestor=modo==='admin',teste=modo==='teste',visitante=modo==='visitante',manuais=modo==='manuais'
 return <Shell atual={manuais?'manuais':gestor?'admin':visitante||!modo&&!user?'visitante':undefined} sair={user&&!visitante?chatGPTSignOutPath('/'):undefined} rodape={!teste&&<a href="/?modo=teste">Simular um pedido e a aprovação</a>}>
  {teste?<Demo/>:gestor&&!user?<section className="sheetlike single"><h1>Gerenciar acessos</h1><p>Entre com a conta do responsável para enviar códigos, liberar os manuais e consultar o histórico.</p><a className="cta full" target="_top" href={chatGPTSignInPath('/?modo=admin')}>Entrar com ChatGPT</a><p className="hint">Quer ler os manuais? <a href="/?modo=visitante">Peça acesso como visitante</a>.</p></section>:<Portal key={modo||'home'} manager={gestor} start={manuais?'Manuais':''}/>}
 </Shell>
}
