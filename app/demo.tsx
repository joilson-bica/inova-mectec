'use client'
import {useState} from 'react'
import {period} from './client'
import {Field} from './ui'
const steps=['A pessoa pede acesso','Você envia o código','A pessoa confirma o código','Você escolhe o prazo','Acesso liberado']
export default function Demo(){
 const [i,step]=useState(0),[days,duration]=useState(7),[attempt,type]=useState('')
 const next=()=>step(i+1),wrong=attempt.length===6&&attempt!=='482915'
 return <section className="sheetlike single">
  <p className="hint" id="passo" role="status">Simulação, passo {i+1} de 5</p>
  <progress aria-labelledby="passo" max={5} value={i+1}/>
  <h1>{steps[i]}</h1>
  <p>Exemplo fictício: nenhum e-mail sai e nenhum acesso é concedido.</p>
  {i===0&&<><Field label="Nome completo" name="nome-exemplo" readOnly value="Ana Silva"/><Field label="E-mail" name="email-exemplo" readOnly value="ana@example.org"/><Field label="Telefone com DDD" name="telefone-exemplo" readOnly value="(53) 9XXXX-XXXX"/><button className="cta full" onClick={next}>Pedir código por e-mail</button></>}
  {i===1&&<><p>Em Administrar, na aba Pessoas, encontre o pedido e toque em <b>Preparar e-mail</b>. Confira o destinatário no aplicativo de e-mail e envie.</p><div className="sample"><h2>Ana Silva</h2><p>ana@example.org</p></div><button className="cta full" onClick={next}>Simular envio do código</button></>}
  {i===2&&<><p>A pessoa volta ao mesmo navegador e digita o código recebido. Neste exemplo, o código é <b>482915</b>.</p><Field label="Código de seis dígitos" name="code" className="code" inputMode="numeric" maxLength={6} value={attempt} onChange={e=>type(e.target.value)} error={wrong?'Digite 482915, o código deste exemplo.':''}/><button className="cta full" disabled={attempt!=='482915'} onClick={next}>Confirmar código</button></>}
  {i===3&&<><p>A pessoa agora aparece em Pendentes. Confira o nome e o e-mail antes de liberar os nove manuais.</p><div className="sample"><h2>Ana Silva</h2><p>ana@example.org</p></div><div className="field"><label htmlFor="prazo">Prazo de acesso</label><select id="prazo" value={days} onChange={e=>duration(Number(e.target.value))}>{[1,7,30].map(n=><option key={n} value={n}>{period(n)}</option>)}</select></div><button className="cta full" onClick={next}>Liberar acesso</button></>}
  {i===4&&<><p>Ana teria acesso por {period(days)}. No painel, use Pessoas para bloquear ou renovar e Histórico para acompanhar as consultas.</p><div className="actions"><a className="cta" href="/?modo=admin">Abrir o painel</a><button onClick={()=>{type('');step(0)}}>Repetir simulação</button></div></>}
 </section>
}
