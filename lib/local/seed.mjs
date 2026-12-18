// Pessoas fictícias para desenvolvimento. Nenhum dado real.
const hour=3600000,day=24*hour

/** @param {number} now */
export function seed(now){
 const person=(name,email,phone,status,expires,changed)=>({id:'mail:'+email,email,name,phone,status,expires,changed})
 return {
  people:[
   person('Bruno Teste','bruno@exemplo.test','53999990001','pending',0,now-2*hour),
   person('Carla Teste','carla@exemplo.test','53999990002','active',now+6*day,now-day),
   person('Diego Teste','diego@exemplo.test','53999990003','active',now-day,now-8*day),
   person('Elisa Teste','elisa@exemplo.test','53999990004','blocked',0,now-3*day),
  ],
  challenges:[
   {id:'00000000-0000-4000-8000-00000000000a',email:'fabio@exemplo.test',name:'Fábio Teste',phone:'53999990005',created:now-5*60000,issued:0,attempts:0,state:'waiting'},
  ],
  events:[
   {uid:'mail:diego@exemplo.test',email:'diego@exemplo.test',label:'Liberação por 7 dias',book:0,at:now-8*day},
   {uid:'mail:elisa@exemplo.test',email:'elisa@exemplo.test',label:'Bloqueio',book:0,at:now-3*day},
   {uid:'mail:carla@exemplo.test',email:'carla@exemplo.test',label:'Liberação por 7 dias',book:0,at:now-day},
   {uid:'mail:carla@exemplo.test',email:'carla@exemplo.test',label:'Consulta',book:6,at:now-5*hour},
   {uid:'mail:bruno@exemplo.test',email:'bruno@exemplo.test',label:'Solicitação confirmada',book:0,at:now-2*hour},
  ],
 }
}
