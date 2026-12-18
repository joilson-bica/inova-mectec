// Prepara o ambiente local sem internet: configuração, banco D1 local, migrações e dados fictícios.
import {randomBytes} from 'node:crypto'
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import path from 'node:path'
import {projectRoot} from './sites-env.mjs'
import {seed} from '../lib/local/seed.mjs'

const tracked='_migracoes_locais'

export async function prepararLocal(){
 const at=(...p)=>path.join(projectRoot,...p)
 // seedy@sites.test é a conta do login simulado (scripts/vite/sites-vite-plugin.ts).
 if(!existsSync(at('.dev.vars')))writeFileSync(at('.dev.vars'),'ADMIN_EMAIL=seedy@sites.test\nDOC_KEY='+randomBytes(32).toString('hex')+'\n',{mode:0o600})

 mkdirSync(at('.sites-runtime'),{recursive:true})
 const configPath=at('.sites-runtime','d1-local.json')
 // Mesmo identificador de vite.config.ts, para usar o mesmo arquivo de banco.
 writeFileSync(configPath,JSON.stringify({name:'central-local',compatibility_date:'2026-05-15',d1_databases:[{binding:'DB',database_name:'site-creator-d1',database_id:'00000000-0000-4000-8000-000000000000'}]}))

 const {getPlatformProxy}=await import('wrangler')
 const proxy=await getPlatformProxy({configPath,persist:{path:at('.wrangler','state','v3')}})
 try{
  const db=proxy.env.DB
  const tables=(await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results.map(t=>t.name)
  const files=readdirSync(at('drizzle')).filter(f=>f.endsWith('.sql')).sort()
  const fresh=!tables.includes('people')
  await db.prepare('CREATE TABLE IF NOT EXISTS '+tracked+' (name TEXT PRIMARY KEY)').run()
  // Bases criadas antes deste script já tinham todas as migrações da época.
  if(!fresh&&!tables.includes(tracked))await db.batch(files.filter(f=>f<'0003').map(f=>db.prepare('INSERT INTO '+tracked+' VALUES(?)').bind(f)))
  const done=new Set((await db.prepare('SELECT name FROM '+tracked).all()).results.map(m=>m.name))
  for(const file of files.filter(f=>!done.has(f))){
   const steps=readFileSync(at('drizzle',file),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean)
   await db.batch([...steps.map(s=>db.prepare(s)),db.prepare('INSERT INTO '+tracked+' VALUES(?)').bind(file)])
  }
  if(fresh){
   const rows=Object.entries(seed(Date.now())).flatMap(([table,list])=>list.map(row=>{
    const keys=Object.keys(row)
    return db.prepare('INSERT INTO '+table+'('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').bind(...Object.values(row))
   }))
   await db.batch(rows)
  }
  return fresh?'Banco local criado com dados fictícios.':'Banco local pronto.'
 }finally{
  await proxy.dispose()
 }
}
