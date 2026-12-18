import {readFile} from 'node:fs/promises'
import path from 'node:path'

/** Em desenvolvimento, entrega as páginas criadas por "npm run manuais". Fica fora do build. */
export function localPages(){
 return {
  name:'manuais-locais',
  apply:'serve',
  configureServer(server){
   server.middlewares.use(async(request,response,next)=>{
    const name=request.url?.match(/^\/pages\/(\d+-\d+\.bin)(?:\?|$)/)?.[1]
    if(!name)return next()
    try{
     const file=await readFile(path.join(server.config.root,'.sites-runtime','pages',name))
     response.setHeader('Content-Type','application/octet-stream')
     response.setHeader('Cache-Control','no-store')
     response.end(file)
    }catch{next()}
   })
  },
 }
}
