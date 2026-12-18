const zone='America/Sao_Paulo'
const full=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})
const dayName=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,weekday:'long',day:'numeric',month:'long'})
const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
export const when=(n:number)=>full.format(n)
export const day=(n:number)=>dayName.format(n)
export const time=(n:number)=>clock.format(n)
export const period=(n:number)=>n===1?'24 horas':n+' dias'
export const order=(id:string)=>id.slice(0,6).toUpperCase()
export const tel=(s:string)=>/^\d{10,11}$/.test(s)?'('+s.slice(0,2)+') '+s.slice(2,-4)+'-'+s.slice(-4):s

export async function api(op:string,args:object={}):Promise<any>{
 let r:Response
 try{
  r=await fetch('/api',{method:'POST',headers:{'X-Central':'1','X-Visitor':new URLSearchParams(location.search).get('modo')==='visitante'?'1':'0','Content-Type':'application/json'},body:JSON.stringify({op,...args}),cache:'no-store'})
 }catch{throw Error('Sem conexão com a central. Verifique a internet e tente novamente.')}
 if(import.meta.env.DEV)window.dispatchEvent(new CustomEvent('central-mode',{detail:r.headers.get('X-Central-Mode')}))
 if(r.status===400)throw Error((await r.json() as any).error)
 if(!r.ok)throw Error(r.status===403?'Acesso indisponível. Atualize a página ou entre novamente.':'A central não respondeu. Tente novamente em alguns instantes.')
 return r.json()
}
