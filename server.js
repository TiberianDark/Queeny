'use strict';
const http=require('node:http'), fs=require('node:fs'), os=require('node:os'), crypto=require('node:crypto'), path=require('node:path');
const {deal,choose,knock,applyMove,legalMoveIndices,chooseAIMove,settle,AI_NAMES,findCurrentQueenHolder}=require('./public/engine.js');
const root=path.join(__dirname,'public');
const port=Number(process.env.PORT||10000);
const host=process.env.RENDER_EXTERNAL_HOSTNAME;
const secret=(process.env.FAMILY_KEY||'').replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
if(!host||!secret||!/^[a-zA-Z0-9_-]{24,128}$/.test(secret))throw Error('Render hostname or FAMILY_KEY is missing or invalid');
const publicOrigin='https://'+host, online=true;
const familyPath='/family/'+secret+'/';
function familyLinks(){return [publicOrigin+familyPath]}
let room=null,revision=0,clock;
const key=()=>crypto.randomBytes(24).toString('hex');
function releaseEmptyTable(){
 if(room && room.people.every(p=>!p.token||Date.now()-p.seen>900000)){room=null;update()}
}
setInterval(releaseEmptyTable,60000).unref();
function check(ok,msg='That action is unavailable. Please refresh.'){if(!ok)throw Error(msg)}
function member(name,photo){
 if(photo){
  check(typeof photo==='string'&&photo.length<49000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo),'Please select another photo.');
  const jpg=Buffer.from(photo.slice(23),'base64');
  const pos=jpg.indexOf(Buffer.from([255,192]));
  check(jpg.readUInt16BE(0)===65496&&pos>0&&pos+9<jpg.length&&jpg.readUInt16BE(pos+5)===144&&jpg.readUInt16BE(pos+7)===144&&jpg.readUInt16BE(jpg.length-2)===65497,'Expected a square JPEG thumbnail.');
 }
 name=String(name||'').trim().slice(0,18);
 check(name,'Enter your name.');
 check(!room?.people.some(p=>p.name.toLowerCase()===name.toLowerCase()),'That name is already taken.');
 return {name,photo:photo||null,token:key(),seen:Date.now()};
}
function options(){
 const used=new Set([...room.people,...room.bots].map(p=>p.name.toLowerCase()));
 const names=AI_NAMES.filter(n=>!used.has(n.toLowerCase()));
 let num=1;
 while(used.has('cpu '+num))num++;
 return [...names,'CPU '+num];
}
function addBot(name){
 const available=options();
 check(name===undefined||available.includes(name),'Choose an available opponent.');
 room.bots.push({name:name??available[0],chosen:name!==undefined});
}
function releaseBot(name){
 let index=room.bots.findIndex(b=>b.name.toLowerCase()===name.toLowerCase());
 if(index<0) index=room.bots.map(b=>b.chosen).lastIndexOf(false);
 room.bots.splice(index,1);
}
function start(){
 const r=room;
 const s=r.game=deal(r.n,{name:r.people[0].name},r.game,id=>!!r.people[id]?.token);

 for(const p of s.players){
  p.isHuman=!!r.people[p.id]?.token;
  p.name=r.people[p.id]?.name||r.bots[p.id-r.people.length].name;
 }
 update();
}
function update(){
 clearTimeout(clock);revision++;
 const s=room?.game;
 if(!s)return;
 if(s.phase==='reveal'){
  clock=setTimeout(()=>{settle(s);update()},1400);return;
 }
 if(s.phase==='choose'){
  if(!s.players[s.chooserSeat].isHuman){choose(s,0);update()}
  return;
 }
 if(s.phase!=='play')return;
 knock(s);
 const i=s.turnPlayerId;
 if(!s.knock&&s.players[i].isHuman)return;
 clock=setTimeout(()=>{
  const index=s.knock?legalMoveIndices(s,s.players[i])[0]:chooseAIMove(s,i,'standard');
  applyMove(s,i,index);update()
 },room.speed)
}
// Send private cards only to their owner. Seat zero is always the viewer.
function view(i){
 const r=room,s=r.game;
 const data={online,invite:i===0&&online?familyLinks()[0]:null,revision,host:i===0,code:r.code,n:r.n,links:i===0?familyLinks():[],people:r.people.map((p,j)=>({name:p.name,online:Date.now()-p.seen<12000,bot:!p.token,id:j}))};
 data.bots=r.bots.map(b=>b.name);
 if(!s){
  if(i===0)data.available=options();
  return data
 }
 const rotate=id=>id==null?null:(id-i+r.n)%r.n;
 const order=Array.from({length:r.n},(_,j)=>(i+j)%r.n);
 data.game={
  phase:s.phase,round:s.round,turnPlayerId:rotate(s.turnPlayerId),chooserSeat:rotate(s.chooserSeat),
  players:order.map((id,j)=>({name:s.players[id].name,id:j,hand:j?{length:s.players[id].hand.length}:s.players[id].hand})),
  handOptions:s.phase==='choose'&&i===s.chooserSeat?s.handOptions:[],
  coins:order.map(id=>s.coins[id]),bank:s.bank,awards:s.awards,
  knock:s.knock,lastCard:s.lastCard,currentSuit:s.currentSuit,mustPlayLowest:s.mustPlayLowest,mustPlayOppColor:s.mustPlayOppColor,
  history:s.history.map(e=>({playerId:rotate(e.playerId),card:e.card})),
  centreRevealed:s.centreRevealed,centreCard:s.centreRevealed?s.centreCard:null,
  held:s.centreRevealed?rotate(findCurrentQueenHolder(s,s.centreCard.suit)):null,
  pots:{queenSuit:s.pots.queenSuit,outWinnerId:rotate(s.pots.outWinnerId),runWinnerId:rotate(s.pots.runWinnerId),queenWinnerId:rotate(s.pots.queenWinnerId)}
 };
 return data
}
const attempts=new Map();
function action(b,ip,family=false){
 releaseEmptyTable();
 if(b.a==='availability'){
  check(family);
  return {links:familyLinks(),online,active:!!room,started:!!room?.game}
 }
 if(b.a==='create'){
  check(family,'Open the full family link to create a table.');
  check(!room,'A table already exists. Join it with the room code or resume your seat.');
  check(Number.isInteger(b.n)&&b.n>=2&&b.n<=8);
  attempts.clear();
  room={bots:[],photos:key(),messages:[],serial:0,code:String(crypto.randomInt(100000,1000000)),n:b.n,speed:[400,1100,1800].includes(b.speed)?b.speed:1100,people:[member(b.name,b.photo)]};
  while(room.bots.length<room.n-1)addBot();
  update();return {token:room.people[0].token}
 }
 check(room,'No table is running. Use the family link to create one.');
 if(b.a==='join'){
  const now=Date.now(), recent=(attempts.get(ip)||[]).filter(t=>now-t<60000);
  check(recent.length<12,'Please wait a minute before trying again.');attempts.set(ip,[...recent,now]);
  check(b.code===room.code,'Check the six-digit code.');
  check(!room.game&&room.people.length<room.n,'This table has started or is full.');
  const p=member(b.name,b.photo);releaseBot(p.name);room.people.push(p);room.photos=key();update();return {token:p.token}
 }
 const i=room.people.findIndex(p=>p.token&&p.token===b.token);
 if(i<0)return {expired:true};
 room.people[i].seen=Date.now();
 const s=room.game;
 if(b.a==='chat'){
  const author=room.people[i];
  const text=typeof b.text==='string'?b.text.trim():'';
  check(text.length>0 && text.length<=240,'Enter a message of up to 240 characters.');
  const now=Date.now();
  check(!author.lastChat||now-author.lastChat>=500,'Please wait a moment before sending again.');
  author.lastChat=now;
  room.messages.push({id:++room.serial,name:author.name,text,at:now});
  if(room.messages.length>80)room.messages.shift();
  return {sent:true}
 }
 if(b.a==='state'){
  const after=Number.isSafeInteger(b.after)?b.after:0;
  return {...view(i),photoVersion:room.photos,photos:b.photoVersion===room.photos?undefined:room.people.map(p=>[p.name,p.photo]),messages:room.messages.filter(m=>m.id>after)}
 }
 if(b.a==='end'){check(i===0);room=null;update();return {expired:true}}
 if(b.a==='remove'){
  check(i===0&&Number.isInteger(b.id)&&b.id>0&&room.people[b.id]?.token);
  if(!s){room.people.splice(b.id,1);addBot();room.photos=key()}
  else {room.people[b.id].token=null;s.players[b.id].isHuman=false}
  update();return view(i)
 }
 if(b.a==='changeAI'){
  check(i===0&&!s&&b.revision===revision,'The table has changed. Choose again.');
  const bot=room.bots.find(x=>x.name===b.previous);
  check(bot&&options().includes(b.name),'Choose an available opponent.');
  bot.name=b.name;bot.chosen=true;
  update();return view(i)
 }
 if(b.a==='resize'){
  check(i===0&&!s,'Only the host can change seats before the first deal.');
  check(b.revision===revision,'The player list changed. Check the new count and try again.');
  check(b.delta===1||b.delta===-1,'Change one AI seat at a time.');
  const total=room.n+b.delta;
  check(total>=Math.max(2,room.people.length)&&total<=8,'Choose between two and eight seats, keeping all joined players.');
  if(b.delta===1)addBot(b.name);
  else{
   const at=b.name===undefined?room.bots.length-1:room.bots.findIndex(bot=>bot.name===b.name);
   check(at>=0,'Choose an AI player at the table.');
   room.bots.splice(at,1);
  }
  room.n=total;update();return view(i)
 }
 if(b.a==='start'){check(i===0&&!s);start();return view(i)}
 check(s&&b.revision===revision,'The table has moved on.');
 if(b.a==='next'){check(i===0&&s.phase==='results');start();return view(i)}
 if(b.a==='choose'){check(s.phase==='choose'&&s.chooserSeat===i&&[0,1].includes(b.index));choose(s,b.index)}
 else{
  check(b.a==='play'&&s.phase==='play'&&s.turnPlayerId===i&&!s.knock&&legalMoveIndices(s,s.players[i]).includes(b.index),'That card cannot be played now.');
  applyMove(s,i,b.index)
 }
 update();return view(i)
}
const types={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png'};
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
 try{
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/healthz'){res.end('OK');return}
  if(req.headers.host!==host){res.writeHead(404);res.end();return}
  if(req.url==='/'&&req.method==='GET'){
   res.setHeader('Content-Type','text/html; charset=utf-8');
   res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Queeny</title>
   <style>body{margin:0;background:#073c34;color:#fff6dd;display:grid;place-items:center;min-height:100dvh;text-align:center;font:18px system-ui}h1{color:#ecc982;font:italic bold 56px Georgia}input,button{padding:14px;border-radius:10px;font:inherit;border:0}button{background:#ecc982;color:#06221e;margin:12px}</style>
   <form><h1>&#9819; Queeny</h1><p>Open your family link or enter the family key.</p><input type=password required aria-label="Family key" autocomplete=off><br><button>Open lobby</button></form>
   <script>document.querySelector('form').onsubmit=e=>{e.preventDefault();const value=document.querySelector('input').value.trim().replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');if(/^[a-zA-Z0-9_-]{24,128}$/.test(value))location.assign('/family/'+value+'/');else alert('Check your family key.')}</script>`);return
  }
  if(!req.url.startsWith(familyPath)){res.writeHead(404);res.end('Check your family link or key.');return}
  req.url=req.url.slice(familyPath.length-1);
  if(req.method==='POST'&&req.url==='/api'){
   res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
   check(req.headers['content-type']==='application/json'&&req.headers.origin===publicOrigin);
   let raw='';req.setEncoding('utf8');for await(const c of req){raw+=c;check(raw.length<51000)}
   const body=JSON.parse(raw);
   res.end(JSON.stringify(action(body,'remote',true)));return
  }
  const file=req.url==='/'?'network.html':req.url.slice(1);
  check(req.method==='GET'&&/^(index\.html|network\.html|table\.css|table\.js|network\.js|engine\.js|voices\.js|avatars\/[a-z]+\.png)$/.test(file));
  res.setHeader('Content-Type',types[file.split('.').pop()]);
  res.setHeader('Cache-Control',file.endsWith('.png')?'private, max-age=86400':'no-cache');
  fs.createReadStream(path.join(file.startsWith('avatars/')?__dirname:root,file)).on('error',()=>{res.statusCode=404;res.end()}).pipe(res)
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
});
server.listen(port,'0.0.0.0',()=>console.log('Queeny is ready'));
