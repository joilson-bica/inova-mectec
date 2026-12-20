import type {ReactNode} from 'react'
/** Cabeçalho, menu e conteúdo principal, iguais em todas as páginas. */
export default async function Shell({atual,sair,children,rodape}:{atual?:'guia'|'manuais'|'visitante'|'admin',sair?:string,children:ReactNode,rodape?:ReactNode}){
 const LocalBanner=import.meta.env.DEV?(await import('../lib/local/panel')).LocalBanner:null
 const menu=[['guia','/guia','Guia'],['manuais','/?modo=manuais','Manuais'],['visitante','/?modo=visitante','Visitante'],['admin','/?modo=admin','Administrar']]
 return <>
  <a className="skip" href="#conteudo">Ir para o conteúdo</a>
  {LocalBanner&&<LocalBanner/>}
  <header><div><img className="inova" alt="INOVA" src="/marca_inova.png" width={441} height={96}/><img className="mectec" alt="MECTEC" src="/marca_mectec.png" width={546} height={106}/>{sair&&<a href={sair} target="_top">Sair</a>}</div></header>
  <nav className="paths" aria-label="Seções"><div>{menu.map(([id,href,nome])=><a key={id} href={href} aria-current={atual===id?'page':undefined}>{nome}</a>)}</div></nav>
  <main id="conteudo" tabIndex={-1}>{children}</main>
  {rodape&&<footer>{rodape}</footer>}
 </>
}
