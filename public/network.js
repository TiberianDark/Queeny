const $=id=>document.getElementById(id), screenEl=$('screen'), panel=$('panel');
const read=k=>{try{return JSON.parse(localStorage.getItem('queeny2.'+k))}catch{return null}};
function save(k,value){try{localStorage.setItem('queeny2.'+k,JSON.stringify(value));return true}catch{return false}}
let s=null, prefs={name:'Nigel',n:6,ai:'standard',speed:1100,voice:true,effects:true,...read('prefs')};
let playing=false,timer,flight,busy=false,audio,notice='',saved=true;
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const portrait=n=>photoMap.has(n)?'<img alt="" src="'+esc(photoMap.get(n))+'">':AI_NAMES.includes(n)?'<img alt="" src="avatars/'+n.toLowerCase()+'.png">':'<div class="avatar">'+esc(initials(n))+'</div>';
function card(c,idx){
 if(!c)return '<span class="card back">'+icon('crown')+'</span>';
 const tag=idx==null?'span':'button', corner='<b>'+rankLabel(c.rank)+'<br>'+suitGlyph(c.suit)+'</b>';
 return '<'+tag+' class="card '+(isRedSuit(c.suit)?'red ':'')+(idx==null?'':'playable')+'" '+(idx==null?'':'data-play="'+idx+'"')+' aria-label="'+rankWordLower(c.rank)+' of '+suitWordLower(c.suit)+'">'+corner+(c.rank>10?icon('royal'):'<i>'+suitGlyph(c.suit)+'</i>')+corner+'</'+tag+'>';
}
const coin=n=>'<span class="coin">♛</span>'+n;
function tick(){
 if(!prefs.effects||!audio)return;
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 o.frequency.value=510;o.frequency.exponentialRampToValueAtTime(105,t+.06);
 g.gain.value=.09;g.gain.exponentialRampToValueAtTime(.001,t+.07);
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.075);
}
function say(text,name){
 if(prefs.voice)playerVoices.speak(text,name)
}
function stop(){
 clearTimeout(timer);flight?.cancel();flight=null;busy=false;
 window.speechSynthesis?.cancel();if(panel.open)panel.close();screenEl.inert=false;
}
function popup(html,cls=''){
 clearTimeout(timer);panel.className=cls;panel.innerHTML=html;
 if(!panel.open){
  const typing=document.activeElement===$('chatText');
  panel.show();
  screenEl.inert=true;
  if(typing)$('chatText').focus();
 }
}
function position(i,n){
 if(document.documentElement.classList.contains('tablet')){
  const sides=n>=6?2:n>=4?1:0,top=n-2*sides;
  if(i<sides)return [13.5,i===0?43:23];
  if(i>=n-sides)return [86.5,i===n-1?43:23];
  return [50+(i-sides-(top-1)/2)*26,7];
 }
 if(n===1)return [50,9];
 if(innerWidth<=950){
 const top=Math.ceil(n/2),j=i<top?i:i-top,m=i<top?top:n-top;
 return [(j+.5)*100/m,i<top?7:21];
 }
 const a=Math.PI*(1.07+.86*i/(n-1));
 return [50+40*Math.cos(a),49+41*Math.sin(a)];
}
function draw(){
 const p=s.players[s.turnPlayerId], live=s.phase==='play',human=live&&!p.id&&!s.knock;
 const legal=human?legalMoveIndices(s,p):[];
 const last=s.history.at(-1), user=s.players[0];
 const instruction=s.lastCard?'Follow with '+rankLabel(s.lastCard.rank+1)+suitGlyph(s.currentSuit):'Lead with your lowest '+(s.mustPlayOppColor||'')+' card';
 $('info').textContent='Round '+s.round+'  ·  '+s.players.length+' players'+(saved?'':'  ·  Save unavailable');
 let title=human?'Your turn':s.phase==='choose'?esc(s.players[s.chooserSeat].name)+' is choosing a hand':live?(s.knock?'Knock · ':'')+esc(p.name)+' to play':esc(p.name)+' is out';
 screenEl.innerHTML='<section class="table">'+s.players.slice(1).map((x,i)=>{
 const [left,top]=position(i,s.players.length-1);
 return '<div id="seat'+x.id+'" class="seat '+(live&&x===p?'active':'')+'" style="left:'+left+'%;top:'+top+'%">'+portrait(x.name)+'<div><strong>'+esc(x.name)+(s.chooserSeat===x.id?' ♛':'')+'</strong><span>'+x.hand.length+' left · '+s.coins[x.id]+'c</span></div>'+playedMarks(s.history,x.id,s.pots.runWinnerId)+'</div>'
 }).join('')+'<div class="pots">'+pots.map(k=>'<div class="pot"><small>'+k+'</small>'+coin(s.bank[k])+'</div>').join('')+'</div><div class="middle">'+card(s.centreRevealed?s.centreCard:null)+'<div id="pile">'+(last?card(last.card):'<span class="card empty"></span>')+'</div></div><div class="message" aria-live="polite">'+title+'<span>'+(human?instruction:notice||(last?esc(s.players[last.playerId].name)+' played '+cardLabel(last.card):'Round '+s.round))+'</span></div><div class="hand'+(user.hand.length>8?' largeHand':'')+'" id="seat0" style="--steps:'+Math.max(1,user.hand.length-1)+'">'+user.hand.map((c,i)=>card(c,legal.includes(i)?i:null)).join('')+'</div><div class="foot row">'+portrait(user.name)+'<strong>'+esc(user.name)+(s.chooserSeat===0?' ♛':'')+'</strong> '+coin(s.coins[0])+playedMarks(s.history,0,s.pots.runWinnerId)+'<button id="ledger">Scores &amp; plays</button></div></section>';
 document.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>play(+b.dataset.play,b));
 $('ledger').onclick=ledger
}
function results(){
 const held=s.held;
 popup('<small>Round '+s.round+' complete</small><h2>Queen reveal</h2><div class="reveal">'+card(s.centreCard)+' '+card({rank:12,suit:s.pots.queenSuit})+'</div><p>Centre card '+cardLabel(s.centreCard)+' · '+(held!==null?'Queen held by '+esc(s.players[held].name):s.pots.queenWinnerId===null?'Queen outside the active hands':'Queen played by '+esc(s.players[s.pots.queenWinnerId].name))+'</p>'+pots.map(k=>{
 const id=s.pots[k+'WinnerId'];return '<div class="row"><small>'+k+'</small><strong>'+(id===null?'Carries over':esc(s.players[id].name))+'</strong><div>'+coin(s.awards[k])+'</div></div>'
 }).join('')+'<hr><div class="row"><strong>Your balance</strong><div>'+coin(s.coins[0])+'</div></div><div class="row"><button data-home>Players</button><button id="next" class="gold">Next round</button></div>');
 if(data.host)$('next').onclick=()=>send('next');else $('next').replaceWith('Waiting for the host')
}
function ledger(){
 if(busy)return;
 popup('<h2>Round '+s.round+'</h2>'+s.players.map(p=>'<div class="row record"><strong>'+esc(p.name)+'</strong>'+playedMarks(s.history,p.id,s.pots.runWinnerId,true)+'<div>'+coin(s.coins[p.id])+'</div></div>').join('')+'<small>★ Run pot winner</small><div class="label">Recent plays</div>'+s.history.slice(-8).reverse().map(e=>'<div class="row">'+esc(s.players[e.playerId].name)+'<strong>'+cardLabel(e.card)+'</strong></div>').join('')+'<button data-close>Back to table</button>')
}
$('settings').onclick=()=>{
 if(busy)return;
 popup('<h2>Settings</h2><p>The host sets the computer players’ speed when creating the table.</p><label class="row">Voice announcements<input style="width:auto" type="checkbox" id="voice"></label><label class="row">Card sounds<input style="width:auto" type="checkbox" id="effects"></label><div class="label">Player voices</div><p id="voiceNote" role="status"></p><div id="voiceRows"></div><button class="gold" id="done">Done</button>', "soundPanel");
 $('voice').checked=prefs.voice;$('effects').checked=prefs.effects;
 const saveVoices=playerVoices.settings();
 $('done').onclick=()=>{saveVoices();prefs.voice=$('voice').checked;prefs.effects=$('effects').checked;save('prefs',prefs);window.speechSynthesis?.cancel();resume()}
}
$('rules').onclick=()=>{if(!busy)popup('<h2>How to play</h2><p>Each player starts with 500 coins and pays one into each pot per round. The player marked ♛ chooses one of two hands. The next seat leads with its lowest card. Aces are low.</p><p>Follow the suit in sequence. When the next card is missing, the last player leads their lowest card of the opposite colour. If they cannot, a knock passes the lead automatically. Gold outlines show your legal moves. Queen badges show played suits. RUN marks three or more consecutive cards by one player. The star marks the first run, which wins the pot. Open Scores &amp; plays for the sequences.</p><p><b>Out</b> goes to the first player to empty their hand. This ends the round.</p><p><b>Run</b> goes to the first player to play three successive cards of the same suit in sequence without interruption.</p><p><b>Queen</b> goes to whoever played the queen matching the hidden centre suit. Unclaimed pots carry forward.</p><button data-close class="gold">Got it</button>')};
$('home').onclick=()=>{lobby()};
panel.onclick=e=>{if(e.target.hasAttribute('data-home'))lobby();else if(e.target.hasAttribute('data-close'))resume()};

// Local multiplayer. Only one request at a time so old replies cannot overwrite newer turns.
let data=null,token=null,pending=false,last=-1,mode='login',queued=null;
const isHostPC=['localhost','127.0.0.1'].includes(location.hostname);
$('home').title='Players and room details';
const familyPage=location.pathname.startsWith('/family/');
const canCreate=familyPage||isHostPC;
let creating=canCreate,photoVersion='',availabilityTimer;
function setAction(create){
 creating=!!create&&canCreate;
 $('size').parentElement.hidden=!creating;$('speedLan').parentElement.hidden=!creating;
 $('code').parentElement.hidden=creating;
 $('go').textContent=creating?'Create table':'Join game';
 $('createMode').setAttribute('aria-pressed',String(creating));
 $('joinMode').setAttribute('aria-pressed',String(!creating));
}
async function availability(){
 const area=$('familyArea');
 if(!area||!canCreate||token)return;
 try{
  const r=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a:'availability'}),signal:AbortSignal.timeout(5000)});
  const state=await r.json();
  if(!r.ok||state.error)throw Error();
  if(area!==$('familyArea')||token)return;
  const change=area.dataset.active!==String(state.active);
  if(!state.active&&parked){
   parked=null;save('seat',null);save('hostSeat',null);
   $('resumeSeat')?.remove();$('newFromMenu')?.remove();$('go').className='gold';
   $('error').textContent='The previous table has closed. You can create a new one.';
  }
  if(change){
   area.dataset.active=String(state.active);
   if(!area.dataset.manual)setAction(!state.active);
  }
  $('tableStatus').textContent=state.started?'Game in progress. Existing players can resume.':state.active?'Table open. Ask the creator for the room code.':'No table yet. Anyone with the family link can create one.';
  $('info').textContent=state.online?'Online':'Home network';
  const list=$('familyLinks');
  if(isHostPC&&list.dataset.links!==JSON.stringify(state.links)){
   list.dataset.links=JSON.stringify(state.links);
   list.innerHTML='<small>Family link</small>';
   if(!state.links.length)list.append(state.online?' Waiting for Cloudflare…':' Connect to your home network.');
   for(const link of state.links){
    const input=document.createElement('input'),button=document.createElement('button');
    input.readOnly=true;input.value=link;input.setAttribute('aria-label','Family link');button.textContent='Copy family link';
    button.onclick=async()=>{input.select();try{await navigator.clipboard.writeText(link);button.textContent='Copied'}catch{button.textContent='Press Ctrl+C to copy'}};
    list.append(input,button);
   }
  }
 }catch{if(area===$('familyArea')&&!token)$('tableStatus').textContent='Waiting for the server…'}
}

let generation=0,controller=null,failures=0,retryAt=0,parked=read('seat');
function connectionScreen(title,note){
 if(exitOptions.open)exitOptions.close();
 $('lostTitle').textContent=title;
 $('lostNote').textContent=note;
 if($('offline').hidden){
  $('offline').hidden=false;
  $('exitNow').focus();
 }
}
function exitToMenu(){
 generation++;
 controller?.abort();controller=null;
 queued=null;pending=false;failures=retryAt=0;
 parked=token||parked;token=null;
 login('Your seat is saved. Resume to play again. Only the creator can end the table for everyone.');
}
$('exitNow').onclick=exitToMenu;
const exitOptions=$('exitOptions');
function exitChoices(fromMenu=false){
 if(exitOptions.open)return;
 const host=fromMenu?read('hostSeat')===parked&&!!parked:data?.host;
 if(!host&&!fromMenu){exitToMenu();return}
 if(!host)return;
 const title=$('exitTitle'),help=$('exitHelp'),end=$('finishMatch'),keep=$('keepSeat');
 title.textContent='Leave the table?';
 help.textContent='Keeping your seat leaves the current table open. End the table to set up a new game with the same family link.';
 keep.hidden=fromMenu;
 keep.onclick=()=>{exitOptions.close();exitToMenu()};
 end.textContent='End table & set up new game';
 end.onclick=()=>{
  title.textContent='End this game?';
  help.textContent='Everyone will leave the table. Hands, scores and chat will be cleared. You can then create a new table with a new room code.';
  keep.hidden=true;
  end.textContent='Yes, end table for everyone';
  end.onclick=()=>{
   exitOptions.close();
   if(fromMenu)token=parked;
   if(!token){login('The previous table is no longer available.');return}
   generation++;controller?.abort();pending=false;queued=null;failures=retryAt=0;
   connectionScreen('Ending table…','Waiting for the server to confirm.');
   send('end')
  };
  $('backToPlay').focus()
 };
 $('backToPlay').onclick=()=>exitOptions.close();
 exitOptions.showModal();
 $('backToPlay').focus()
}
$('exitSeat').onclick=()=>exitChoices();
$('retryNow').onclick=()=>{
 if(!token)return;
 generation++;controller?.abort();pending=false;queued=null;
 retryAt=0;send('state')
};
function login(msg=''){
 if(exitOptions.open)exitOptions.close();
 $('offline').hidden=true;$('exitSeat').hidden=true;

 clearInterval(availabilityTimer);photoVersion='';photoMap.clear();resetChat();
 stop();playing=false;s=null;data=null;last=-1;mode='login';$('info').textContent='Home network';
 screenEl.innerHTML='<section class="lobby"><div class="fan">'+['S','D','C','H'].map((suit,i)=>card({suit,rank:12}).replace('class="card','style="--a:'+(i*18-27)+'deg" class="card')).join('')+'</div><h1>Queeny</h1><section id="familyArea"><div id="familyLinks"></div><div class="row" id="actionTabs"><button id="createMode">Host</button><button id="joinMode">Join</button></div><p id="tableStatus"></p></section><div class="profile">'+AI_NAMES.map(n=>'<button data-name="'+n+'">'+portrait(n)+n+'</button>').join('')+'</div><div class="row"><label>Your name<input id="who" maxlength="18" placeholder="Name" value="'+esc(read('lanName')||(isHostPC?'Nigel':''))+'"></label><label>Players<select id="size"><option>2</option><option>3</option><option>4</option><option>5</option><option selected>6</option><option>7</option><option>8</option></select></label><label>AI speed<select id="speedLan"><option value="1100">Normal</option><option value="400">Fast</option><option value="1800">Relaxed</option></select></label><label>Room code<input id="code" inputmode="numeric" maxlength="6" placeholder="000000"></label></div><p id="error"></p><button class="gold" id="go">'+(isHostPC?'Create table':'Join game')+'</button><p><a style="color:var(--gold)" href="index.html">Single player</a></p></section>';
 $('error').textContent=msg;
 $('createMode').hidden=!canCreate;
 $('createMode').onclick=()=>{$('familyArea').dataset.manual='1';setAction(true)};
 $('joinMode').onclick=()=>{$('familyArea').dataset.manual='1';setAction(false)};
 setAction(canCreate);
 if(canCreate){availability();availabilityTimer=setInterval(availability,4000)}
 if(parked){
  const btn=document.createElement('button');
  btn.id='resumeSeat';btn.textContent='Resume table';
  btn.className='gold';$('go').before(btn);
  $('go').className='';
  if(read('hostSeat')===parked){
   const fresh=document.createElement('button');
   fresh.id='newFromMenu';fresh.textContent='End table & start fresh';
   fresh.onclick=()=>exitChoices(true);btn.after(fresh);
  }
  btn.onclick=()=>{
   token=parked;failures=retryAt=0;
   connectionScreen('Connecting…','Checking whether your seat is still available.');
   send('state')
  }
 }
 const mark=()=>document.querySelectorAll('[data-name]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.name===$('who').value&&!picked));
 $('who').oninput=mark;mark();photoPicker($('who'),$('go'));
 document.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>{$('who').value=b.dataset.name;clearPick();mark()});
 $('go').onclick=()=>{
  const name=$('who').value.trim();save('lanName',name);
  send(creating?'create':'join',{name,photo:picked,n:+$('size')?.value,speed:+$('speedLan')?.value,code:$('code')?.value})
 }
}
function seatCount(){
 const humans=data.people.filter(p=>!p.bot).length,ai=data.n-humans;
 const adjust=!s&&data.host;
 const controls=adjust?'<div class="row"><button id="addOpponent" '+(data.n>=8?'disabled':'')+'>+ Add AI</button></div>':'';
 const hint=s?'':ai?'New arrivals replace a matching name or an automatic AI first.':data.n===8?'All eight seats are taken.':'No AI players. The host can add a seat for another person.';
 return '<section class="seatCount" aria-label="Players at the table"><div class="totals" aria-live="polite"><div><strong>'+humans+'</strong>Human'+(humans===1?'':'s')+'</div><div><strong>'+ai+'</strong>AI</div><div><strong>'+data.n+'</strong>Total</div></div>'+controls+(hint?'<p>'+hint+'</p>':'')+'</section>'
}
function botRoster(){
 if(!data.bots?.length)return '';
 const controls=data.host&&!s;
 return '<section class="botRoster"><div class="label">AI players</div>'+data.bots.map((name,i)=>
  '<div class="botLine">'+portrait(name)+'<strong>'+esc(name)+'</strong>'+(controls?
    '<button data-swap="'+i+'">Change</button><button data-drop="'+i+'" '+(data.n<=2?'disabled':'')+'>Remove</button>':'')+'</div>'
 ).join('')+'</section>'
}
let lastPickerRev;
function pickBot(previous){
 lastPickerRev=data.revision;
 const available=data.available,rev=data.revision;
 if(!available)return;
 const title=previous?'Replace '+esc(previous):'Add AI player';
 popup('<h2>'+title+'</h2><p>Choose an available opponent.</p><div class="opponents">'+available.map((name,i)=>
 '<button data-pick="'+i+'">'+portrait(name)+'<strong>'+esc(name)+'</strong></button>').join('')+'</div><button data-close>Cancel</button>','botPicker');
 panel.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
  const name=available[+b.dataset.pick];
  resume();
  if(data.revision!==rev){alert('The player list has changed. Please choose again.');return}
  if(previous)send('changeAI',{previous,name});
  else send('resize',{delta:1,name})
 })
}
function roomHtml(){
 const web=data.host&&data.online?(data.invite?'<section class="invite"><small>Family link</small><input readonly id="invite" aria-label="Family link" value="'+esc(data.invite)+'"><button id="copyInvite">Copy family link</button><p>This link also allows new tables. Send the current code separately.</p></section>':'<p>Waiting for the online link. Check the host window if this persists.</p>'):'';
 return web+'<small>Room code</small><h2 style="letter-spacing:5px">'+data.code+'</h2>'+(data.host&&!data.online?'<p style="text-align:center">On the same Wi-Fi, open<br><strong>'+data.links.map(esc).join('<br>')+'</strong></p>':'')+seatCount()+data.people.map(p=>'<div class="row">'+portrait(p.name)+'<strong>'+esc(p.name)+'</strong><span>'+(p.bot?'Computer':p.online?p.id?'Connected':'Host':'Offline')+'</span>'+(data.host&&p.id&&!p.bot?'<button data-remove="'+p.id+'">'+(s?'Use AI':'Remove')+'</button>':'')+'</div>').join('')+botRoster()+'<div style="height:14px"></div>'+(s?'<button data-close class="gold">Return to table</button>':data.host?'<button id="startMatch" class="gold">Start game</button>':'Waiting for the host')+(data.host?' <button id="end">End table</button>':'')
}
function wire(){
 if($('addOpponent'))$('addOpponent').onclick=()=>pickBot();
 document.querySelectorAll('[data-swap]').forEach(b=>b.onclick=()=>pickBot(data.bots[+b.dataset.swap]));
 document.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>send('resize',{delta:-1,name:data.bots[+b.dataset.drop]}));
 const copy=$('copyInvite');
 if(copy)copy.onclick=async()=>{
  $('invite').select();
  try{await navigator.clipboard.writeText(data.invite);copy.textContent='Copied'}catch{copy.textContent='Press Ctrl+C to copy'}
 };
 if($('startMatch'))$('startMatch').onclick=()=>send('start');
 if($('end'))$('end').onclick=()=>exitChoices();
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{if(confirm(s?'Replace this player with a computer for the rest of this match?':'Remove this player?'))send('remove',{id:+b.dataset.remove})})
}
function lobby(){
 if(!data||!s)return;
 mode='roster';panel.dataset.people=JSON.stringify(data.people);popup(roomHtml());wire()
}
function resume(){if(panel.open)panel.close();screenEl.inert=false;mode='game';last=-1;render()}
function render(){
 if(!data)return;
 const old=s;
 s=data.game;
 if(!s){
  if(panel.open&&panel.classList.contains('botPicker')&&lastPickerRev!==data.revision)stop();
  const summary=JSON.stringify([data.people,data.bots,data.n,data.invite,photoVersion]);
  if(mode!=='waiting'||screenEl.dataset.summary!==summary){
   mode='waiting';screenEl.dataset.summary=summary;screenEl.innerHTML='<section class="lobby waitingRoom">'+roomHtml()+'</section>';wire()
  }
  return
 }
 if(panel.open&&mode==='roster'){
  const signature=JSON.stringify(data.people);
  if(panel.dataset.people!==signature){panel.dataset.people=signature;panel.innerHTML=roomHtml();wire()}
  return;
 }
 if(data.revision===last)return;
 if(panel.open&&mode!=='choice'&&mode!=='results')return;
 last=data.revision;playing=true;mode='game';stop();draw();
 if(s.phase==='choose'&&s.chooserSeat===0){
  mode='choice';
  popup('<h2>Choose your hand</h2>'+s.handOptions.map((h,i)=>'<button style="--steps:'+Math.max(1,h.length-1)+'" data-hand="'+i+'"><small>Hand '+(i?'B':'A')+'</small><br>'+'<span class="choiceCards">'+h.map(c=>card(c)).join('')+'</span>'+'</button>').join('')+'<button data-home>Players</button>','choice');
  panel.querySelectorAll('[data-hand]').forEach(b=>b.onclick=()=>send('choose',{index:+b.dataset.hand}))
 }else if(s.phase==='results'){mode='results';results()}
 else if(old&&old.round===s.round&&s.history.length>old.history.length){
  const event=s.history.at(-1),c=event.card;
  const from=$('seat'+event.playerId).getBoundingClientRect(),to=$('pile').getBoundingClientRect();
  $('pile').animate([{transform:'translate('+(from.x+from.width/2-to.x-to.width/2)+'px,'+(from.y+from.height/2-to.y-to.height/2)+'px) scale(.65)'},{transform:'none'}],{duration:280,easing:'ease-out'});
  tick();say(rankWordLower(c.rank)+(old.currentSuit?'':' of '+suitWordLower(c.suit))+(s.phase==='reveal'?', and out':''),s.players[event.playerId].name)
 }
}
function play(index){send('play',{index})}
async function send(a,body={}){
 if(a==='state'&&(!token||Date.now()<retryAt))return;
 if(failures&&a!=='state')return;
 if(pending){if(a!=='state'&&!queued)queued=[a,body,data?.revision];return}
 pending=true;
 const attempt=generation,abort=new AbortController();
 controller=abort;
 const timeout=setTimeout(()=>abort.abort(),5000);
 let received=false;
 try{
  const response=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a,token,photoVersion,after:lastMessage,revision:data?.revision,...body}),signal:abort.signal});
  const reply=await response.json();
  if(attempt!==generation)return;
  if(response.status>=500)throw Error('Host unavailable');
  received=true;
  failures=retryAt=0;$('offline').hidden=true;
  if(reply.expired&&a==='end'){
   token=parked=null;queued=null;save('seat',null);save('hostSeat',null);login('Table closed. Choose your players and select Create table.');setAction(true);return
  }
  if(a==='end'&&reply.error){
   exitToMenu();$('error').textContent=reply.error;return;
  }
  if(reply.error||reply.expired){
   if(a==='state'||reply.expired){
    token=parked=null;queued=null;save('seat',null);save('hostSeat',null);
    login(reply.error||'This seat is no longer active.')
   }else if($('error'))$('error').textContent=reply.error;else alert(reply.error);
   return
  }
  if(reply.token){
   token=parked=reply.token;save('seat',token);queued=['state',{}];
   connectionScreen('Connecting…','Opening your table.');
  }else{
   if(!data||data.host!==reply.host)save('hostSeat',reply.host?token:null);
   clearInterval(availabilityTimer);data=reply;$('exitSeat').hidden=false;
   if(reply.photos){
    photoVersion=reply.photoVersion;photoMap.clear();
    for(const [name,image] of reply.photos)if(image)photoMap.set(name,image);
   }
   receiveChat(reply.messages);render()
  }
 }catch(e){
  if(attempt!==generation)return;
  console.error(e);queued=null;
  if(received){
   exitToMenu();$('error').textContent='The table could not be displayed. Refresh this page and select Resume table.';
  }else if(a==='end'){
   exitToMenu();$('error').textContent='Could not confirm whether the table closed. Check the connection and try Resume table.';
  }else if(token){
   failures++;
   retryAt=failures>=3?Infinity:Date.now()+2000*failures;
   connectionScreen(failures>=3?'Connection lost':'Reconnecting…',failures>=3?
    'Automatic retries have stopped. Check the host PC and Wi-Fi, then retry or exit to the menu.':
    'The host is not responding. You can exit now and resume later.');
  }else if($('error'))$('error').textContent='Cannot reach the host PC. Check the server and Wi-Fi.';
 }finally{
  clearTimeout(timeout);
  if(attempt===generation){
   pending=false;controller=null;
   if(queued){const q=queued;queued=null;if(q[2]===undefined||q[2]===data?.revision)send(q[0],q[1])}
  }
 }
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||exitOptions.open)return;
 if(!$('offline').hidden){exitToMenu();return}
 if(!$('chatBox').hidden&&(document.activeElement.closest('#chatBox')||!dockChat()))showChat(false);
 else if(panel.open)resume();
});
panel.oncancel=e=>{e.preventDefault();resume()};
document.addEventListener('click',()=>{try{audio??=new AudioContext();audio.resume()}catch{}},true);
window.onresize=()=>{if(s)draw()};
const wide=matchMedia('(min-width:1260px)');
const dockChat=()=>wide.matches&&!document.documentElement.classList.contains('tablet');
let lastMessage=0,unread=0;
const box=$('chatBox'),toggle=$('chatToggle'),log=$('messages'),field=$('chatText');
function showChat(on){
 box.hidden=!on;
 document.body.classList.toggle('chatOpen',on);
 toggle.setAttribute('aria-expanded',String(on));
 if(on){unread=0;log.scrollTop=log.scrollHeight}
 toggle.textContent=unread?'Chat ('+unread+')':'Chat';
}
function resetChat(){
 lastMessage=unread=0;log.replaceChildren();field.value='';$('chatError').textContent='';
 showChat(false);toggle.hidden=true;
}
toggle.onclick=()=>showChat(box.hidden);
$('hideChat').onclick=()=>{showChat(false);toggle.focus()};
wide.addEventListener('change',()=>{if(!toggle.hidden)showChat(dockChat())});
function receiveChat(items){
 const fresh=toggle.hidden;
 if(fresh){toggle.hidden=false;showChat(dockChat())}
 if(!items?.length)return;
 const follow=log.scrollHeight-log.clientHeight-log.scrollTop<55;
 for(const m of items){
  if(m.id<=lastMessage)continue;
  lastMessage=m.id;
  const line=document.createElement('article');
  line.innerHTML=portrait(m.name)+'<div><div class="by"><strong></strong><time></time></div><p></p></div>';
  line.querySelector('strong').textContent=m.name;
  line.querySelector('time').textContent=new Date(m.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  line.querySelector('p').textContent=m.text;
  log.append(line);
  if(log.children.length>80)log.firstElementChild.remove();
  if(box.hidden&&!fresh)unread++;
 }
 if(follow||fresh)log.scrollTop=log.scrollHeight;
 if(unread)toggle.textContent='Chat ('+unread+')';
}
$('compose').onsubmit=async e=>{
 e.preventDefault();
 const text=field.value.trim(),user=token,session=generation;
 if(!text||!user||$('postChat').disabled)return;
 $('postChat').disabled=true;$('chatError').textContent='';
 try{
  const r=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a:'chat',token:user,text}),signal:AbortSignal.timeout(5000)});
  const answer=await r.json();
  if(user!==token||session!==generation)return;
  if(!answer.sent){$('chatError').textContent=answer.error||'Your seat is no longer active.';return}
  if(field.value.trim()===text)field.value='';
  log.scrollTop=log.scrollHeight;
  send('state');
 }catch{if(token===user&&generation===session)$('chatError').textContent='Could not confirm delivery. Check the chat before retrying.'}
 finally{$('postChat').disabled=false}
};

login(parked?'You have a saved seat. Resume to check whether the table is still running.':'');
setInterval(()=>{if(token&&Date.now()>=retryAt)send('state')},300);
