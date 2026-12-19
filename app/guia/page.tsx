import Shell from '../shell'
import {idiomas,telas,type Idioma,type Tela} from './textos'
export const metadata={title:'Guia de operação • INOVA + MECTEC',description:'Como usar a lavadora e a secadora e o que fazer se o pagamento não liberar a máquina.'}

type Busca={searchParams:Promise<{idioma?:string,tela?:string}>}
export default async function Guia({searchParams}:Busca){
 const busca=await searchParams
 const lingua=(Object.keys(idiomas).includes(busca.idioma||'')?busca.idioma:'pt') as Idioma
 const tela=telas.find(t=>t===busca.tela),t=idiomas[lingua]
 const link=(para?:Tela,l=lingua)=>{const q=new URLSearchParams({...(l!=='pt'&&{idioma:l}),...(para&&{tela:para})}).toString();return '/guia'+(q&&'?'+q)}
 const foto=(nome:string,alt:string,legenda?:string)=><figure><img src={'/guia-publico/'+nome+'.webp'} alt={alt} width={840} height={840}/>{legenda&&<figcaption>{legenda}</figcaption>}</figure>
 return <Shell atual="guia"><div className="guide" lang={t.codigo}>
  <div className="title"><h1>{tela?t[tela].nome:t.titulo}</h1>
   <nav className="langs" aria-label={t.idioma}>{(Object.keys(idiomas) as Idioma[]).map(l=><a key={l} href={link(tela,l)} lang={idiomas[l].codigo} aria-current={l===lingua?'true':undefined}>{l.toUpperCase()}</a>)}</nav></div>
  {!tela&&<>
   <section className="sheetlike manual-access"><h2>{t.area}</h2><p>{t.acesso}</p><a className="cta full" href="/?modo=visitante">{t.abrir}</a></section>
   <h2>{t.pergunta}</h2>
   <ul className="choices">{telas.map(x=><li key={x}><a className={x} href={link(x)}><b>{t[x].nome}</b><span>{t[x].resumo}</span></a></li>)}</ul>
   <p className="hint"><a href="/guia-publico/guia-de-operacao.pdf" download>{t.baixar}</a></p>
  </>}
  {(tela==='lavadora'||tela==='secadora')&&<div className="howto">
   {foto(tela,t[tela].foto)}
   <ol><li><h2>{t.escolha[0]}</h2><p>{t.escolha[1]}</p></li><li><h2>{t.inicio} {tela==='lavadora'?'F2':'PGM'}</h2><p>{t.confira}</p></li></ol>
  </div>}
  {tela==='pagamento'&&<>
   <div className="pair">{foto('lavadora-pagamento','Aguardando pagamento',t.lavadora.nome)}{foto('secadora-pagamento','Aguardando pagamento',t.secadora.nome)}</div>
   <h2>{t.pagamento.aviso}</h2><p>{t.pagamento.texto}</p>
  </>}
  {tela&&<nav className="next" aria-label={t.titulo}><a href={link()}>‹ {t.menu}</a>{telas.filter(x=>x!==tela).map(x=><a key={x} href={link(x)}>{t[x].nome}</a>)}</nav>}
 </div></Shell>
}
