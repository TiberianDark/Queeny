const $=id=>document.getElementById(id), screenEl=$('screen'), panel=$('panel');
const read=k=>{try{return JSON.parse(localStorage.getItem('queeny2.'+k))}catch{return null}};
function save(k,value){try{localStorage.setItem('queeny2.'+k,JSON.stringify(value));return true}catch{return false}}
let s=read('match'), prefs={name:'Nigel',n:6,ai:'standard',speed:1100,voice:true,effects:true,...read('prefs')};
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
 window.speechSynthesis?.cancel();if(panel.open)panel.close();
}
function popup(html,cls=''){
 clearTimeout(timer);panel.className=cls;panel.innerHTML=html;
 if(!panel.open)panel.showModal();
}
function resume(){if(panel.open)panel.close();if(playing)turn()}
$('soloExit').onclick=()=>lobby();
function lobby(){
 $('soloExit').hidden=true;
 stop();photoMap.clear();playing=false;$('info').textContent='';notice='';
 screenEl.innerHTML='<section class="lobby"><div class="fan">'+['S','D','C','H'].map((suit,i)=>card({suit,rank:12}).replace('class="card','style="--a:'+(i*18-27)+'deg" class="card')).join('')+'</div><h1>Queeny</h1><div class="label">Choose your player</div><div class="profile">'+AI_NAMES.map(n=>'<button data-name="'+n+'">'+portrait(n)+n+'</button>').join('')+'</div><div class="row"><label>Name<input maxlength="18" id="player" value="'+esc(prefs.name)+'"></label><label>Players<select id="count"><option>6</option><option>7</option><option>8</option></select></label><label>Opponents<select id="difficulty"><option value="basic">Basic</option><option value="standard">Standard</option></select></label></div><div class="row actions">'+(s?'<button id="continue" class="gold">Resume round '+s.round+'</button>':'')+'<button id="new" class="'+(s?'':'gold')+'">New game</button></div><div class="label">♠　♥　2.2.5　♦　♣</div></section>';
 $('count').value=prefs.n;$('difficulty').value=prefs.ai;
 function mark(){document.querySelectorAll('[data-name]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.name===$('player').value&&!picked))}
 $('player').oninput=mark;mark();photoPicker($('player'),$('new'));
 document.querySelectorAll('[data-name]').forEach(b=>b.onclick=()=>{$('player').value=b.dataset.name;clearPick();mark()});
 if(s)$('continue').onclick=()=>{if(prefs.photo)photoMap.set(prefs.name,prefs.photo);playing=true;turn()};
 $('new').onclick=()=>{
 if(s){popup('<h2>Start again?</h2><p>A new game replaces your saved match and resets all balances to 500 coins.</p><div class="row"><button data-close>Cancel</button><button class="gold" id="reset">New game</button></div>');$('reset').onclick=start}
 else start()
 };
}
function start(){
 prefs.name=$('player').value.trim()||'You';prefs.n=+$('count').value;prefs.ai=$('difficulty').value;
 prefs.photo=picked;save('prefs',prefs);begin(null)
}
function begin(prev){
 stop();playing=true;if(prefs.photo)photoMap.set(prefs.name,prefs.photo);
 s=deal(prefs.n,{name:prefs.name,avatarKey:prefs.name},prev);
 notice='';turn();
 document.querySelectorAll('.seat,.hand .card').forEach((b,i)=>b.animate([{opacity:0,scale:'.6'},{opacity:1,scale:'1'}],{duration:250,delay:i*35,fill:'backwards'}));
 tick()
}
function position(i,n){
 if(document.documentElement.classList.contains('tablet')){
  const sides=n>=6?2:n>=4?1:0,top=n-2*sides;
  if(i<sides)return [13.5,i===0?43:23];
  if(i>=n-sides)return [86.5,i===n-1?43:23];
  return [50+(i-sides-(top-1)/2)*26,7];
 }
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
 let title=human?'Your turn':s.phase==='choose'?'Choose your hand':live?(s.knock?'Knock · ':'')+esc(p.name)+' to play':esc(p.name)+' is out';
 screenEl.innerHTML='<section class="table">'+s.players.slice(1).map((x,i)=>{
 const [left,top]=position(i,s.players.length-1);
 return '<div id="seat'+x.id+'" class="seat '+(live&&x===p?'active':'')+'" style="left:'+left+'%;top:'+top+'%">'+portrait(x.name)+'<div><strong>'+esc(x.name)+(s.chooserSeat===x.id?' ♛':'')+'</strong><span>'+x.hand.length+' left · '+s.coins[x.id]+'c</span></div>'+playedMarks(s.history,x.id,s.pots.runWinnerId)+'</div>'
 }).join('')+'<div class="pots">'+pots.map(k=>'<div class="pot"><small>'+k+'</small>'+coin(s.bank[k])+'</div>').join('')+'</div><div class="middle">'+card(s.centreRevealed?s.centreCard:null)+'<div id="pile">'+(last?card(last.card):'<span class="card empty"></span>')+'</div></div><div class="message" aria-live="polite">'+title+'<span>'+(human?instruction:notice||(last?esc(s.players[last.playerId].name)+' played '+cardLabel(last.card):'Round '+s.round))+'</span></div><div class="hand" id="seat0" style="--steps:'+Math.max(1,user.hand.length-1)+'">'+user.hand.map((c,i)=>card(c,legal.includes(i)?i:null)).join('')+'</div><div class="foot row">'+portrait(user.name)+'<strong>'+esc(user.name)+(s.chooserSeat===0?' ♛':'')+'</strong> '+coin(s.coins[0])+playedMarks(s.history,0,s.pots.runWinnerId)+'<button id="ledger">Scores &amp; plays</button></div></section>';
 document.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>play(+b.dataset.play,b));
 $('ledger').onclick=ledger
}
function turn(){
 $('soloExit').hidden=!playing;
 clearTimeout(timer);busy=false;
 if(!playing)return;
 if(s.phase==='play')knock(s);
 saved=save('match',s);draw();
 if(s.phase==='choose'){
 popup('<h2>Choose your hand</h2>'+s.handOptions.map((h,i)=>'<button style="--steps:'+Math.max(1,h.length-1)+'" data-hand="'+i+'"><small>Hand '+(i?'B':'A')+'</small><br>'+'<span class="soloChoices">'+h.map(c=>card(c)).join('')+'</span>'+'</button>').join('')+'<button data-home>Back to menu</button>','choice');
 panel.querySelectorAll('[data-hand]').forEach(b=>b.onclick=()=>{choose(s,+b.dataset.hand);panel.close();turn()});return;
 }
 if(s.phase==='results'){results();return}
 if(s.phase==='reveal'){timer=setTimeout(()=>{settle(s);turn()},900);return}
 if(s.turnPlayerId||s.knock)timer=setTimeout(()=>{
 let id=s.turnPlayerId;
 play(s.knock?legalMoveIndices(s,s.players[id])[0]:chooseAIMove(s,id,prefs.ai))
 },prefs.speed)
}
function play(idx,source){
 if(busy||panel.open||s.phase!=='play')return;
 const id=s.turnPlayerId,p=s.players[id],c=p.hand[idx];
 if(!legalMoveIndices(s,p).includes(idx))return;
 busy=true;
 const from=(source||$('seat'+id)).getBoundingClientRect(),to=$('pile').getBoundingClientRect();
 const el=document.createElement('div');el.innerHTML=card(c);el.className='middle';el.style.cssText='position:fixed;pointer-events:none;left:'+to.x+'px;top:'+to.y+'px;transform:none';
 document.body.append(el);
 flight=el.animate([{transform:'translate('+(from.x+from.width/2-to.x-to.width/2)+'px,'+(from.y+from.height/2-to.y-to.height/2)+'px) rotate(-14deg) scale(.7)'},{transform:'none'}],{duration:Math.min(330,prefs.speed*.6),easing:'ease-out'});
 flight.oncancel=()=>el.remove();
 flight.onfinish=()=>{
 el.remove();flight=null;
 const full=!s.currentSuit;
 notice=(s.knock?'Knock · ':'')+esc(p.name)+' played '+cardLabel(c);
 applyMove(s,id,idx);tick();
 say(rankWordLower(c.rank)+(full?' of '+suitWordLower(c.suit):'')+(s.phase==='reveal'?', and out':''),p.name);
 turn()
 }
}
function results(){
 const held=findCurrentQueenHolder(s,s.pots.queenSuit);
 popup('<small>Round '+s.round+' complete</small><h2>Queen reveal</h2><div class="reveal">'+card(s.centreCard)+' '+card({rank:12,suit:s.pots.queenSuit})+'</div><p>Centre card '+cardLabel(s.centreCard)+' · '+(held!==null?'Queen held by '+esc(s.players[held].name):s.pots.queenWinnerId===null?'Queen outside the active hands':'Queen played by '+esc(s.players[s.pots.queenWinnerId].name))+'</p>'+pots.map(k=>{
 const id=s.pots[k+'WinnerId'];return '<div class="row"><small>'+k+'</small><strong>'+(id===null?'Carries over':esc(s.players[id].name))+'</strong><div>'+coin(s.awards[k])+'</div></div>'
 }).join('')+'<hr><div class="row"><strong>Your balance</strong><div>'+coin(s.coins[0])+'</div></div><div class="row"><button data-home>Menu</button><button id="next" class="gold">Next round</button></div>');
 $('next').onclick=()=>begin(s)
}
function ledger(){
 if(busy)return;
 popup('<h2>Round '+s.round+'</h2>'+s.players.map(p=>'<div class="row record"><strong>'+esc(p.name)+'</strong>'+playedMarks(s.history,p.id,s.pots.runWinnerId,true)+'<div>'+coin(s.coins[p.id])+'</div></div>').join('')+'<small>★ Run pot winner</small><div class="label">Recent plays</div>'+s.history.slice(-8).reverse().map(e=>'<div class="row">'+esc(s.players[e.playerId].name)+'<strong>'+cardLabel(e.card)+'</strong></div>').join('')+'<button data-close>Back to table</button>')
}
$('settings').onclick=()=>{
 if(busy)return;
 popup('<h2>Settings</h2><label>Play speed<select id="speed"><option value="1800">Relaxed</option><option value="1100">Normal</option><option value="400">Fast</option><option value="100">Turbo</option></select></label><label class="row">Voice announcements<input style="width:auto" type="checkbox" id="voice"></label><label class="row">Card sounds<input style="width:auto" type="checkbox" id="effects"></label><div class="label">Player voices</div><p id="voiceNote" role="status"></p><div id="voiceRows"></div><button class="gold" id="done">Done</button>', "soundPanel");
 $('speed').value=prefs.speed;$('voice').checked=prefs.voice;$('effects').checked=prefs.effects;
 const saveVoices=playerVoices.settings();
 $('done').onclick=()=>{saveVoices();prefs.speed=+$('speed').value;prefs.voice=$('voice').checked;prefs.effects=$('effects').checked;save('prefs',prefs);window.speechSynthesis?.cancel();resume()}
}
$('rules').onclick=()=>{if(!busy)popup('<h2>How to play</h2><p>Each player starts with 500 coins and pays one into each pot per round. The player marked ♛ chooses one of two hands. The next seat leads with its lowest card. Aces are low.</p><p>Follow the suit in sequence. When the next card is missing, the last player leads their lowest card of the opposite colour. If they cannot, a knock passes the lead automatically. Gold outlines show your legal moves. Queen badges show played suits. RUN marks three or more consecutive cards by one player. The star marks the first run, which wins the pot. Open Scores &amp; plays for the sequences.</p><p><b>Out</b> goes to the first player to empty their hand. This ends the round.</p><p><b>Run</b> goes to the first player to play three successive cards of the same suit in sequence without interruption.</p><p><b>Queen</b> goes to whoever played the queen matching the hidden centre suit. Unclaimed pots carry forward.</p><button data-close class="gold">Got it</button>')};
$('home').onclick=()=>{if(playing)lobby()};
panel.onclick=e=>{if(e.target.hasAttribute('data-home'))lobby();else if(e.target.hasAttribute('data-close'))resume()};
panel.oncancel=e=>{e.preventDefault();if(playing&&['choose','results'].includes(s.phase))lobby();else resume()};
document.addEventListener('click',()=>{try{audio??=new AudioContext();audio.resume()}catch{}},true);
window.onresize=()=>{if(playing&&!busy)draw()};
lobby();
