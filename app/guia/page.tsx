import Shell from '../shell'
import {capa,idiomas,telas,type Idioma,type Tela} from './textos'
export const metadata={title:'Guia de operação • INOVA + MECTEC',description:'Como usar a lavadora e a secadora e o que fazer se o pagamento não liberar a máquina.'}

type Busca={searchParams:Promise<{idioma?:string,tela?:string}>}
export default async function Guia({searchParams}:Busca){
 const busca=await searchParams
 const lingua=(Object.keys(idiomas).includes(busca.idioma||'')?busca.idioma:'pt') as Idioma
 const tela=telas.find(t=>t===busca.tela),t=idiomas[lingua]
 const link=(para?:Tela,l=lingua)=>{const q=new URLSearchParams({...(l!=='pt'&&{idioma:l}),...(para&&{tela:para})}).toString();return '/guia'+(q&&'?'+q)}
 const tecla=tela==='lavadora'?'F2':'PGM'
 const foto=(nome:string,alt:string,legenda?:string)=><figure className={nome}><div className="frame"><img src={'/guia-publico/'+nome+'.webp'} alt={alt} width={840} height={840}/></div>{legenda&&<figcaption>{legenda}</figcaption>}</figure>
 return <Shell atual="guia"><div className={tela?'guide':'guide home'} lang={t.codigo}>
  <div className="hero"><div className="title"><h1>{tela?t[tela].nome:t.titulo}</h1>
   <nav className="langs" aria-label={t.idioma}>{(Object.keys(idiomas) as Idioma[]).map(l=><a key={l} href={link(tela,l)} lang={idiomas[l].codigo} aria-current={l===lingua?'true':undefined}>{l.toUpperCase()}</a>)}</nav></div>
   {!tela&&<section className="manual-access"><h2>{t.area}</h2><p>{t.acesso}</p><a className="cta full" href="/?modo=visitante">{t.abrir}</a></section>}
  </div>
  {!tela&&<>
   <h2>{t.pergunta}</h2>
   <ul className="choices">{telas.map(x=><li key={x}><a className={x} href={link(x)}><span className="photo"><img src={'/guia-publico/'+capa[x]+'.webp'} alt="" width={840} height={840}/></span><span className="label"><b>{t[x].nome}</b><span>{t[x].resumo}</span></span></a></li>)}</ul>
   <p className="hint"><a href="/guia-publico/guia-de-operacao.pdf" download>{t.baixar}</a></p>
  </>}
  {(tela==='lavadora'||tela==='secadora')&&<div className="howto">
   {foto(tela,t[tela].foto)}
   <ol><li><h2>{t.escolha[0]}</h2><p>{t.escolha[1]}</p><div className="keys" aria-hidden="true"><kbd className="up"/><kbd className="down"/></div></li><li><h2>{t.inicio} {tecla}</h2><p>{t.confira}</p><div className="keys" aria-hidden="true"><kbd className="on">{tecla}</kbd></div></li></ol>
  </div>}
  {tela==='pagamento'&&<div className="due">
   <section className="stop"><h2>{t.pagamento.aviso}</h2><p>{t.pagamento.texto}</p></section>
   <div className="pair">{foto('lavadora-pagamento','Aguardando pagamento',t.lavadora.nome)}{foto('secadora-pagamento','Aguardando pagamento',t.secadora.nome)}</div>
  </div>}
  {tela&&<nav className="next" aria-label={t.titulo}><a href={link()}>‹ {t.menu}</a>{telas.filter(x=>x!==tela).map(x=><a key={x} href={link(x)}>{t[x].nome}</a>)}</nav>}
 </div></Shell>
}
