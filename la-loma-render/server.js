// La Loma United - servidor (solo Node, sin dependencias)
const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000;
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,"data");
const SECRET=process.env.SECRET||crypto.randomBytes(32).toString("hex");
const PUB=path.join(__dirname,"public");
const UP_URL=process.env.UPSTASH_REDIS_REST_URL,UP_TOKEN=process.env.UPSTASH_REDIS_REST_TOKEN;
const PLAYERS=[[8,"P. Gómez"],[80,"Navas Jr."],[11,"Edufi"],[16,"Heredia"],[9,"Moyacanito"],[6,"Juli"],[3,"Serra"],[7,"Porte"],[10,"Samuelillo"],[69,"Sierra Jr."],[1,"Guille"]];
const FM=["1-2-1","2-2","3-1","1-3"];
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
// Usuario = nombre del jugador. Contraseña = el mismo nombre (se puede cambiar con la variable PASSWORDS).
let EXTRA={};try{EXTRA=JSON.parse(process.env.PASSWORDS||"{}")}catch(e){}
const USERS={};PLAYERS.forEach(([id,n])=>{const k=norm(n);USERS[k]={id,name:n,pass:EXTRA[k]!==undefined?String(EXTRA[k]):k}});
const sha=s=>crypto.createHash("sha256").update(String(s)).digest();
const same=(a,b)=>crypto.timingSafeEqual(sha(a),sha(b));
function checkLogin(user,pass){const u=USERS[norm(user)];const given=EXTRA[norm(user)]!==undefined?String(pass||""):norm(pass);const ok=same(u?u.pass:"x"+crypto.randomBytes(4).toString("hex"),given);return u&&ok?u:null}
const b64=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const sign=p=>crypto.createHmac("sha256",SECRET).update(p).digest("base64url");
function mint(name){const p=b64({u:name,e:Date.now()+30*864e5});return p+"."+sign(p)}
function verify(t){if(!t||typeof t!=="string")return null;const[p,s]=t.split(".");if(!p||!s)return null;let a=Buffer.from(sign(p)),b=Buffer.from(s);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;try{const o=JSON.parse(Buffer.from(p,"base64url"));return o.e>Date.now()?o.u:null}catch(e){return null}}
// ---------- estado
const SEED=[[1,"2026-11-15","FS PARTIZAN",1],[2,"2026-11-22","RACING NAZARENO FS",0],[3,"2026-11-29","SHARK TARDONES FS",0],[4,"2026-12-13","COMBINADA FC",1],[5,"2026-12-20","STANDAR DE VIEJAS",0],[6,"2027-01-10","LOS FLOJIÑOS",1],[7,"2027-01-17","REAL CLUB RENACIDOS",0],[8,"2027-01-24","SAMBA FS",1],[9,"2027-01-31","CHARLIES F.S.",0],[10,"2027-02-07","ECONOMICAS",1],[11,"2027-02-14","QUINTERCIOS 089",0],[12,"2027-02-21","LOS ROCOCOLOS",1],[13,"2027-03-07","C.D. AMPARO",0],[14,"2027-03-14","LA TAPADERA",0],[15,"2027-04-04","RATONCHENGLADBACH FS",1],[16,"2027-04-11","CAFETERIA LAS BOTIJAS",0],[17,"2027-04-18","MAKINARIOS F.S.",1],[18,"2027-04-25","SIDDHARTA VIYUELA",0],[19,"2027-05-09","ENTRENARANJOS CITY",1],[20,"2027-05-16","BARRILITO FS",0],[21,"2027-05-23","BAR EL CHICHA",1]];
const seedM=()=>SEED.map(([j,d,r,h])=>[d,r,h,null,null,"",j]);
const defaultState=()=>({cal:1,P:PLAYERS.map(([id])=>({id,g:0,a:0,y:0,r:0})),M:seedM(),L:Array.from({length:7},()=>({f:"1-2-1",s:[1,3,8,10,9],k:0})),by:"",at:0});
const int=(v,d,max=999)=>Number.isInteger(v)&&v>=0&&v<=max?v:d;
const txt=(s,n)=>String(s||"").replace(/[<>&"'`\\]/g,"").trim().slice(0,n);
function cleanX(x){if(!x||typeof x!=="object")return null;const ids=new Set(PLAYERS.map(p=>p[0])),o={};
if(Array.isArray(x.c))o.c=[...new Set(x.c.filter(i=>ids.has(i)))];
if(Array.isArray(x.t))o.t=[...new Set(x.t.filter(i=>ids.has(i)))].slice(0,5);
if(x.e&&typeof x.e==="object"){o.e={};for(const k of Object.keys(x.e)){const id=+k,v=x.e[k];if(ids.has(id)&&Array.isArray(v))o.e[id]=[0,1,2,3].map(i=>int(v[i],0,99))}}
return Object.keys(o).length?o:null}
function clean(b,cur){const o={P:[],M:[],L:[],by:cur.by,at:cur.at,cal:cur.cal};
for(const p of cur.P){const q=Array.isArray(b.P)?b.P.find(x=>x&&x.id===p.id):null;o.P.push({id:p.id,g:int(q&&q.g,p.g),a:int(q&&q.a,p.a|0),y:int(q&&q.y,p.y),r:int(q&&q.r,p.r)})}
if(Array.isArray(b.M))for(const m of b.M.slice(0,80)){if(!Array.isArray(m)||!/^\d{4}-\d\d-\d\d$/.test(m[0]))continue;const r=txt(m[1],40);if(!r)continue;const pl=Number.isInteger(m[3])&&Number.isInteger(m[4]);o.M.push([m[0],r,m[2]?1:0,pl?int(m[3],0,99):null,pl?int(m[4],0,99):null,/^([01]\d|2[0-3]):[0-5]\d$/.test(m[5])?m[5]:"",int(m[6],0,99),cleanX(m[7])])}
const ids=new Set([0,...PLAYERS.map(p=>p[0])]);
for(let i=0;i<7;i++){const l=Array.isArray(b.L)?b.L[i]:null,c=cur.L[i];const s=l&&Array.isArray(l.s)&&l.s.length===5&&l.s.every(x=>ids.has(x))?l.s:c.s;o.L.push({f:l&&FM.includes(l.f)?l.f:c.f,s,k:l&&(l.k===0||l.k===1)?l.k:c.k})}
return o}
let STATE=defaultState();
async function up(cmd){const r=await fetch(UP_URL,{method:"POST",headers:{Authorization:"Bearer "+UP_TOKEN},body:JSON.stringify(cmd)});return (await r.json()).result}
async function loadState(){try{let raw=null;if(UP_URL&&UP_TOKEN)raw=await up(["GET","laloma_state"]);else{const f=path.join(DATA_DIR,"state.json");if(fs.existsSync(f))raw=fs.readFileSync(f,"utf8")}
if(raw){const d=JSON.parse(raw);STATE=clean(d,defaultState());STATE.by=txt(d.by,40);STATE.at=int(d.at,0,9e15);STATE.cal=d.cal?1:0;if(!STATE.cal){const have=new Set(STATE.M.map(m=>m[0]+m[1]));for(const m of seedM())if(!have.has(m[0]+m[1]))STATE.M.push(m);STATE.cal=1;saveState()}}}catch(e){console.error("No se pudo leer el estado:",e.message)}}
let saving=Promise.resolve();
function saveState(){const raw=JSON.stringify(STATE);saving=saving.then(async()=>{try{if(UP_URL&&UP_TOKEN)await up(["SET","laloma_state",raw]);else{fs.mkdirSync(DATA_DIR,{recursive:true});const f=path.join(DATA_DIR,"state.json"),t=f+".tmp";fs.writeFileSync(t,raw);fs.renameSync(t,f)}}catch(e){console.error("No se pudo guardar:",e.message)}});return saving}
// ---------- votos de los partidos (notas 0-10, un voto por persona y partido)
let VOTES={t:{},v:{},ip:{},mv:{},mvv:{},mvip:{}};
async function loadVotes(){try{let raw=null;if(UP_URL&&UP_TOKEN)raw=await up(["GET","laloma_votes"]);else{const f=path.join(DATA_DIR,"votes.json");if(fs.existsSync(f))raw=fs.readFileSync(f,"utf8")}
if(raw){const d=JSON.parse(raw);if(d&&typeof d==="object")VOTES={t:d.t||{},v:d.v||{},ip:d.ip||{},mv:d.mv||{},mvv:d.mvv||{},mvip:d.mvip||{}}}}catch(e){console.error("No se pudieron leer los votos:",e.message)}}
function saveVotes(){const raw=JSON.stringify(VOTES);saving=saving.then(async()=>{try{if(UP_URL&&UP_TOKEN)await up(["SET","laloma_votes",raw]);else{fs.mkdirSync(DATA_DIR,{recursive:true});const f=path.join(DATA_DIR,"votes.json"),t=f+".tmp";fs.writeFileSync(t,raw);fs.renameSync(t,f)}}catch(e){console.error("No se pudo guardar los votos:",e.message)}});return saving}
const mkey=m=>m[0]+"|"+m[1];
const vtries=new Map();
function vlimited(ip){const now=Date.now(),a=(vtries.get(ip)||[]).filter(t=>now-t<10*60e3);a.push(now);vtries.set(ip,a);return a.length>40}
// ---------- limite de intentos
const tries=new Map();
function limited(ip){const now=Date.now(),a=(tries.get(ip)||[]).filter(t=>now-t<10*60e3);tries.set(ip,a);return a.length>=8}
function fail(ip){const a=tries.get(ip)||[];a.push(Date.now());tries.set(ip,a)}
// ---------- http
const TYPES={".html":"text/html; charset=utf-8",".png":"image/png",".json":"application/json"};
const send=(res,code,body,type="application/json",extra={})=>{res.writeHead(code,{"Content-Type":type,"X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",...extra});res.end(typeof body==="string"||Buffer.isBuffer(body)?body:JSON.stringify(body))};
function body(req,max=1e6){return new Promise((ok,no)=>{let n=0;const c=[];req.on("data",d=>{n+=d.length;if(n>max){no(new Error("grande"));req.destroy()}else c.push(d)});req.on("end",()=>{try{ok(JSON.parse(Buffer.concat(c).toString()||"{}"))}catch(e){no(e)}});req.on("error",no)})}
const manifest=(admin)=>({name:admin?"La Loma United · Admin":"La Loma United",short_name:admin?"La Loma Admin":"La Loma",start_url:admin?"/admin":"/",scope:admin?"/admin":"/",display:"standalone",background_color:"#0b0b0d",theme_color:"#0b0b0d",icons:[{src:"/icon.png",sizes:"365x380",type:"image/png",purpose:"any"}]});
http.createServer(async(req,res)=>{const url=new URL(req.url,"http://x"),p=url.pathname,ip=(req.headers["x-forwarded-for"]||req.socket.remoteAddress||"").split(",")[0].trim();
try{
if(req.method==="GET"&&(p==="/"||p==="/admin"||p==="/admin/")){const adm=p!=="/";return send(res,200,fs.readFileSync(path.join(PUB,"index.html")),TYPES[".html"],{"Cache-Control":"no-cache","X-Frame-Options":"DENY",...(adm?{"X-Robots-Tag":"noindex, nofollow"}:{})})}
if(req.method==="GET"&&p==="/icon.png")return send(res,200,fs.readFileSync(path.join(PUB,"icon.png")),TYPES[".png"],{"Cache-Control":"public, max-age=86400"});
if(req.method==="GET"&&(p==="/app.webmanifest"||p==="/admin.webmanifest"))return send(res,200,manifest(p==="/admin.webmanifest"),"application/manifest+json");
if(req.method==="GET"&&p==="/healthz")return send(res,200,{ok:true});
if(req.method==="GET"&&p==="/api/state")return send(res,200,{P:STATE.P,M:STATE.M,L:STATE.L,by:STATE.by,at:STATE.at},"application/json",{"Cache-Control":"no-store"});
if(req.method==="POST"&&p==="/api/login"){if(limited(ip))return send(res,429,{error:"Demasiados intentos. Espera unos minutos."});const b=await body(req,2e3);const u=checkLogin(b.user,b.pass);if(!u){fail(ip);return send(res,401,{error:"Usuario o contraseña incorrectos"})}return send(res,200,{token:mint(u.name),user:u.name},"application/json",{"Cache-Control":"no-store"})}
if(req.method==="POST"&&p==="/api/state"){const m=/^Bearer (.+)$/.exec(req.headers.authorization||"");const who=verify(m&&m[1]);if(!who)return send(res,401,{error:"Sesión caducada"});const b=await body(req);STATE=clean(b,STATE);STATE.by=txt(who,40);STATE.at=Date.now();await saveState();return send(res,200,{ok:true,at:STATE.at})}
if(req.method==="GET"&&p==="/api/votes")return send(res,200,{t:VOTES.t,mv:VOTES.mv},"application/json",{"Cache-Control":"no-store"});
if(req.method==="POST"&&p==="/api/vote"){if(vlimited(ip))return send(res,429,{error:"Demasiados intentos. Espera unos minutos."});const b=await body(req,4e3);
const m=typeof b.m==="string"?b.m:"";if(!STATE.M.some(x=>Number.isInteger(x[3])&&Number.isInteger(x[4])&&mkey(x)===m))return send(res,400,{error:"Ese partido no se puede votar"});
if(typeof b.cid!=="string"||!/^[a-z0-9]{16,40}$/.test(b.cid))return send(res,400,{error:"Dispositivo no válido"});
const ids=new Set(PLAYERS.map(x=>x[0])),r={};if(b.r&&typeof b.r==="object")for(const k of Object.keys(b.r)){const id=+k,v=b.r[k];if(ids.has(id)&&typeof v==="number"&&isFinite(v)&&v>=0&&v<=10)r[id]=Math.round(v*10)/10}
if(!Object.keys(r).length)return send(res,400,{error:"Puntúa al menos a un jugador"});
const h=crypto.createHash("sha256").update(b.cid).digest("hex").slice(0,24),ih=crypto.createHash("sha256").update(ip+SECRET).digest("hex").slice(0,16);
const vv=VOTES.v[m]||(VOTES.v[m]=[]),ipc=VOTES.ip[m]||(VOTES.ip[m]={});
if(vv.includes(h))return send(res,409,{error:"Ya has votado en este partido"});
if((ipc[ih]||0)>=15||vv.length>=5000)return send(res,429,{error:"Demasiados votos desde esta conexión"});
const t=VOTES.t[m]||(VOTES.t[m]={});for(const id in r){const c=t[id]||(t[id]=[0,0]);c[0]=Math.round((c[0]+r[id])*10)/10;c[1]+=1}
vv.push(h);ipc[ih]=(ipc[ih]||0)+1;await saveVotes();return send(res,200,{ok:true,t:t})}
if(req.method==="POST"&&p==="/api/mvp"){if(vlimited(ip))return send(res,429,{error:"Demasiados intentos. Espera unos minutos."});const b=await body(req,2e3);
const m=typeof b.m==="string"?b.m:"";if(!STATE.M.some(x=>Number.isInteger(x[3])&&Number.isInteger(x[4])&&mkey(x)===m))return send(res,400,{error:"Ese partido no se puede votar"});
if(typeof b.cid!=="string"||!/^[a-z0-9]{16,40}$/.test(b.cid))return send(res,400,{error:"Dispositivo no válido"});
const id=+b.p;if(!PLAYERS.some(x=>x[0]===id))return send(res,400,{error:"Jugador no válido"});
const h=crypto.createHash("sha256").update(b.cid).digest("hex").slice(0,24),ih=crypto.createHash("sha256").update(ip+SECRET).digest("hex").slice(0,16);
const vv=VOTES.mvv[m]||(VOTES.mvv[m]=[]),ipc=VOTES.mvip[m]||(VOTES.mvip[m]={});
if(vv.includes(h))return send(res,409,{error:"Ya has votado al MVP de este partido"});
if((ipc[ih]||0)>=15||vv.length>=5000)return send(res,429,{error:"Demasiados votos desde esta conexión"});
const t=VOTES.mv[m]||(VOTES.mv[m]={});t[id]=(t[id]||0)+1;vv.push(h);ipc[ih]=(ipc[ih]||0)+1;await saveVotes();return send(res,200,{ok:true,mv:t})}
if(req.method==="POST"&&p==="/api/votes/reset"){const mm=/^Bearer (.+)$/.exec(req.headers.authorization||"");if(!verify(mm&&mm[1]))return send(res,401,{error:"Sesión caducada"});const b=await body(req,2e3);const m=String(b.m||"");delete VOTES.t[m];delete VOTES.v[m];delete VOTES.ip[m];delete VOTES.mv[m];delete VOTES.mvv[m];delete VOTES.mvip[m];await saveVotes();return send(res,200,{ok:true})}
send(res,404,{error:"No encontrado"})}catch(e){send(res,400,{error:"Petición no válida"})}}).listen(PORT,()=>{Promise.all([loadState(),loadVotes()]).then(()=>console.log("La Loma United en el puerto "+PORT+(UP_URL?" (Upstash)":" (archivo "+DATA_DIR+")")))});
