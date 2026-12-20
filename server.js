import express from 'express'
import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {validate} from './ledger.js'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('.',import.meta.url))
const port=Number(process.env.PORT||4173)
let query
if(process.env.DATABASE_URL){
 const {Pool}=await import('pg')
 const db=new Pool({connectionString:process.env.DATABASE_URL})
 query=async(sql,...args)=>(await db.query(sql,args)).rows
}else{
 const {DatabaseSync}=await import('node:sqlite')
 const db=new DatabaseSync(process.env.DB_PATH||join(root,'coinfolio.sqlite'))
 query=async(sql,...args)=>db.prepare(sql.replace(/\$\d/g,'?')).all(...args)
}
await query('CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY,salt TEXT,hash TEXT,payload TEXT,version INTEGER)')
const app=express(),sessions=new Map(),attempts=new Map()
app.disable('x-powered-by')
app.use((req,res,next)=>{
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host))return res.sendStatus(403)
 res.set('X-Frame-Options','DENY').set('X-Content-Type-Options','nosniff')
 if(req.method!=='GET'&&(req.headers.origin!=='http://'+req.headers.host||!req.is('application/json')))return res.sendStatus(403)
 next()
})
app.use(express.json({limit:'1mb'}))
app.use('/api',(req,res,next)=>{
 res.set('Cache-Control','no-store')
 req.token=req.headers.cookie?.match(/(?:^|; *)cf=([a-f0-9]{64})/)?.[1]
 const session=sessions.get(req.token)
 if(session?.until>Date.now())req.user=session.user
 next()
})
const token=()=>randomBytes(32).toString('hex')
const empty={entries:[],watch:[],alerts:[],wallets:[],currency:'GBP'}
app.post('/api/auth',async(req,res)=>{
 const {name,password,register}=req.body
 if(typeof name!=='string'||!/^[-a-zA-Z0-9_]{3,32}$/.test(name)||typeof password!=='string'||password.length<10||password.length>128)
  return res.status(400).send('Use 3–32 letters, digits, underscores or hyphens and a password of 10–128 characters.')
 const key=req.ip, times=(attempts.get(key)||[]).filter(t=>t>Date.now()-60000)
 if(times.length>=15)return res.status(429).send('Wait one minute before trying again.')
 attempts.set(key,[...times,Date.now()])
 const [row]=await query('SELECT salt,hash FROM accounts WHERE name=$1',name)
 const salt=row?.salt||token()
 const hash=await promisify(scrypt)(password,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024})
 if(register){
  if(row)return res.status(409).send('Username already used.')
  const created=await query('INSERT INTO accounts VALUES($1,$2,$3,$4,0) ON CONFLICT DO NOTHING RETURNING name',name,salt,hash.toString('hex'),JSON.stringify(empty))
  if(!created.length)return res.status(409).send('Username already used.')
 }else if(!row||!timingSafeEqual(hash,Buffer.from(row.hash,'hex')))return res.status(401).send('Incorrect username or password.')
 const id=token()
 sessions.delete(req.token)
 sessions.set(id,{user:name,until:Date.now()+43200000})
 res.cookie('cf',id,{httpOnly:true,sameSite:'strict',maxAge:43200000}).json({name})
})
app.post('/api/logout',(req,res)=>{sessions.delete(req.token);res.clearCookie('cf').json({})})
app.get('/api/me',async(req,res)=>{
 if(!req.user)return res.json(null)
 const [row]=await query('SELECT payload,version FROM accounts WHERE name=$1',req.user)
 res.json({name:req.user,version:row.version,data:JSON.parse(row.payload)})
})
app.put('/api/me',async(req,res)=>{
 if(!req.user)return res.status(401).send('Session ended. Reload and sign in.')
 const {name,data,version}=req.body
 if(name!==req.user)return res.status(409).send('Account changed. Reload the page.')
 try{validate(data)}catch(e){return res.status(400).send(e.message)}
 const [row]=await query('UPDATE accounts SET payload=$1,version=version+1 WHERE name=$2 AND version=$3 RETURNING version',JSON.stringify(data),name,version)
 if(!row)return res.status(409).send('Portfolio changed elsewhere. Reload before saving.')
 res.json(row)
})
app.use(express.static(join(root,'dist')))
app.use((err,req,res,next)=>res.status(500).send('Unable to complete request. Check the local server.'))
app.listen(port,'127.0.0.1',()=>console.log('Coinfolio Pro  http://127.0.0.1:'+port))
