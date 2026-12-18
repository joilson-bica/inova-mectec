import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
for(const path of fs.readdirSync('drizzle').sort())if(path.endsWith('.sql'))db.exec(fs.readFileSync('drizzle/'+path,'utf8'))
const wrap=(s,v=[])=>({bind:(...vs)=>wrap(s,vs),run:()=>({meta:db.prepare(s).run(...v)}),first:()=>db.prepare(s).get(...v),all:()=>({results:db.prepare(s).all(...v)})})
const env={DB:{prepare:wrap,batch:a=>a.map(q=>q.run())},ADMIN_EMAIL:'admin@test.local',DOC_KEY:'dummy'}
let u=null,cookie='',visitor='0'
const code=fs.readFileSync('app/api/central.ts','utf8').replace(/^import .*$/gm,'').replaceAll('export ','').replaceAll('.first<any>()','.first()')
const POST=new Function('env','getChatGPTUser','lengths',stripTypeScriptTypes(code)+';return central')(env,()=>u,[0,85,94,15,15,1,13,3,3,3])
async function call(op,data={},expected=200){const r=await POST(new Request('https://example.org/api',{method:'POST',headers:{'x-central':'1','x-visitor':visitor,cookie},body:JSON.stringify({op,...data})}));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];assert.equal(r.status,expected,op+' '+r.status);return r.json()}
const admin={userId:'admin',email:env.ADMIN_EMAIL}
const form={consent:true,name:'Ana Silva',account:'ana@test.local',phone:'(53) 99999-9999'}
const test={b:1,p:0}
await call('read',test,403)
u=admin;visitor='1'
assert.equal((await call('status')).status,'guest')
const c=await call('start',{...form,account:'cancel@example.org'})
assert.equal((await call('progress',c)).state,'waiting')
await call('cancel',c)
assert.equal((await call('progress',c)).state,'closed')
const {id}=await call('start',form)
assert.equal((await call('progress',{id})).state,'waiting')
await call('issue',{id},403)
u=null;visitor='0'
await call('start',form,400)
await call('issue',{id},403);await call('verify',{id,code:'000000'},400)
u=admin
assert.equal((await call('status')).queue.length,1)
const m=await call('issue',{id});const pin=m.text.match(/[0-9]{6}/)[0]
assert.equal((await call('progress',{id})).state,'manual')
u=null;await call('verify',{id,code:pin})
await call('verify',{id,code:pin},400)
assert.equal((await call('status')).status,'pending')
await call('read',test,403)
await call('approve',{id:'mail:'+form.account,days:1},403)
u=admin;const user=(await call('status')).people[0]
await call('approve',{id:user.id,days:1});u=null;await call('read',test)
u=admin;await call('block',{id:user.id});u=null;await call('read',test,403);await call('logout');assert.equal((await call('status')).status,'guest')
u=admin;const {secret}=await call('connect');u=null;await call('pull',{secret:'wrong'},403)
for(const account of ['time@test.local','attempts@test.local','admin@test.local']){
 const {id}=await call('start',{...form,account})
 const mail=await call('pull',{secret});assert.equal(mail.email,account);await call('receipt',{id:mail.id,issued:mail.issued,secret,ok:true})
 const code=mail.text.match(/[0-9]{6}/)[0]
 if(account.startsWith('time'))db.exec('UPDATE challenges SET issued=1')
 if(account.startsWith('attempts'))for(let i=0;i<5;i++)await call('verify',{id,code:code==='123456'?'000000':'123456'},400)
 await call('verify',{id,code},account===admin.email?200:400)
 assert.ok(!(await call('status')).admin)
}
console.log('OK manual + gmail mock, verification, expiry, attempts, replay, roles, approval, block and logout')
