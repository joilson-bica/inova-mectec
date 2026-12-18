'use client'
import {createContext,useContext,useEffect,useRef,useState,type InputHTMLAttributes,type ReactNode} from 'react'

type Question={title:string,body?:string,action:string,danger?:boolean,text?:string}
type Helpers={ask:(q:Question)=>Promise<boolean>,say:(text:string)=>void,copy:(text:string,done:string)=>Promise<void>}
const Context=createContext<Helpers>(null!)
export const useTools=()=>useContext(Context)

/** Confirmação, aviso curto e cópia de texto usados em todas as telas. */
export function Tools({children}:{children:ReactNode}){
 const box=useRef<HTMLDialogElement>(null),answer=useRef<(ok:boolean)=>void>(()=>{})
 const [question,put]=useState<Question>(),[toast,say]=useState('')
 useEffect(()=>{if(question&&!box.current?.open)box.current?.showModal()},[question])
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>say(''),6000);return()=>clearTimeout(t)},[toast])
 const ask=(q:Question)=>new Promise<boolean>(done=>{answer.current=done;put(q)})
 const close=(ok:boolean)=>{box.current?.close();put(undefined);answer.current(ok)}
 const copy=async(text:string,done:string)=>{
  try{await navigator.clipboard.writeText(text);say(done)}
  catch{await ask({title:'Copie o texto',body:'O navegador não permitiu copiar sozinho. Selecione o texto abaixo e copie.',text,action:'Fechar'})}
 }
 return <Context.Provider value={{ask,say,copy}}>
  {children}
  <dialog ref={box} aria-labelledby="pergunta" onCancel={e=>{e.preventDefault();close(false)}}>
   {question&&<>
    <h2 id="pergunta">{question.title}</h2>
    {question.body&&<p>{question.body}</p>}
    {question.text&&<textarea readOnly rows={6} aria-label="Texto para copiar" value={question.text} onFocus={e=>e.target.select()}/>}
    <div className="actions end">
     {!question.text&&<button onClick={()=>close(false)}>Cancelar</button>}
     <button className={question.danger?'cta destroy':'cta'} onClick={()=>close(true)}>{question.action}</button>
    </div>
   </>}
  </dialog>
  <div className="toast" role="status">{toast}</div>
 </Context.Provider>
}

/** Campo com rótulo, ajuda e erro ligados ao controle. */
export function Field({label,hint,error,...input}:{label:string,hint?:string,error?:string}&InputHTMLAttributes<HTMLInputElement>){
 const id='campo-'+input.name
 return <div className="field">
  <label htmlFor={id}>{label}</label>
  <input id={id} aria-invalid={error?true:undefined} aria-describedby={[hint&&id+'-ajuda',error&&id+'-erro'].filter(Boolean).join(' ')||undefined} {...input}/>
  {hint&&<p className="hint" id={id+'-ajuda'}>{hint}</p>}
  {error&&<p className="error" id={id+'-erro'}>{error}</p>}
 </div>
}

const stages=['Pedido','Código','Liberação']
export function Stages({at}:{at:number}){
 return <ol className="stages">{stages.map((s,i)=><li key={s} className={i<at?'done':undefined} aria-current={i===at?'step':undefined}>{s}{i<at&&<span className="sr"> concluído</span>}</li>)}</ol>
}
