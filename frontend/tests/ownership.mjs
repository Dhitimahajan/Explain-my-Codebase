import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const db=new PGlite()
const a='00000000-0000-4000-8000-000000000001', b=a.replace(/1$/,'2')
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users (id uuid primary key);
insert into auth.users values ('${a}'), ('${b}');
create function auth.uid() returns uuid language sql stable as
$$select current_setting('request.jwt.claim.sub')::uuid$$;
grant usage on schema auth to authenticated;`)
await db.exec(await readFile(new URL('../../supabase/migrations/202612130001_workspace.sql',import.meta.url),'utf8'))
const asUser=id=>db.exec(`set role authenticated; set request.jwt.claim.sub='${id}'`)
const table='public.workspace_items'
const add=(kind,key,data)=>db.query('insert into '+table+'(kind,item_key,data) values ($1,$2,$3) returning *',[kind,key,data])
await asUser(a)
const timer={started:1,elapsed:0,ended:null,mode:'Stopwatch'}
for(const item of [['profile','me',{hours:3}],['task','one',{title:'read'}],['bookmark','a/b',{}],['session','s',timer],['analysis','id',{status:'success'}],['visit','a/b',{}]]){
 assert.equal((await add(...item)).rows[0].owner_id,a)
}
await assert.rejects(add('session','s2',timer),/unique/)
await assert.rejects(add('task','two',{title:' '}),/check constraint/)
await assert.rejects(add('bookmark','a/b',{}),/unique/)
await asUser(b)
assert.equal((await db.query('select * from '+table)).rows.length,0)
assert.equal((await db.query('update '+table+' set revision=2 returning *')).rows.length,0)
assert.equal((await db.query('delete from '+table+' returning *')).rows.length,0)
await assert.rejects(db.exec(`insert into ${table}(owner_id,kind,item_key,data) values ('${a}','profile','me','{}')`),/permission denied/)
await add('session','s',timer)
await asUser(a)
assert.equal((await db.query('select * from '+table)).rows.length,6)
const finish=()=>db.query(`update ${table} set data=$1,revision=2 where kind='session' and revision=1 returning *`,[{...timer,ended:5}])
assert.equal((await finish()).rows.length,1)
assert.equal((await finish()).rows.length,0)
await add('session','s2',timer)
await db.exec('set role anon')
await assert.rejects(db.query('select * from '+table),/permission denied/)
await db.exec('reset role')
await db.exec(await readFile(new URL('../../supabase/migrations/202612210001_copilot.sql',import.meta.url),'utf8'))
const turns = 'public.copilot_turns'
await asUser(a)
await db.query('insert into '+turns+'(scope,thread,payload) values ($1,$2,$3)', ['a'.repeat(64),'one',{query:'fixture'}])
await asUser(b)
assert.equal((await db.query('select * from '+turns)).rows.length,0)
assert.equal((await db.query('delete from '+turns+' returning *')).rows.length,0)
await asUser(a)
assert.equal((await db.query('delete from '+turns+' returning *')).rows.length,1)
await db.exec('set role anon')
await assert.rejects(db.query('select * from '+turns),/permission denied/)
await db.close()
console.log('Postgres policies passed: anonymous denial, two isolated owners, validation, timer uniqueness and stale updates')
