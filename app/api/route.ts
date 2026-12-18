import {central} from './central'
export const dynamic='force-dynamic'

export async function POST(r:Request){
 // O modo local (banco de teste, e-mail simulado e mock) existe só em desenvolvimento.
 // Em produção este trecho sai do build e qualquer falha continua negando o acesso.
 if(import.meta.env.DEV){
  const {local}=await import('../../lib/local/api')
  return local(r)
 }
 return central(r)
}
