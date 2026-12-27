// Resolve by name because each multiplayer client sees a different seat order.
const playerVoices=(()=>{
 const synth=window.speechSynthesis;
 const available=!!synth && typeof window.SpeechSynthesisUtterance==='function';
 const key=n=>'player:'+n;
 const tones=[['Natural',1,1.08],['Deep',.71,.94],['Bright',1.28,1.12],['Calm',.88,.9],
              ['Light',1.15,1.02],['Low',.8,1.13],['Lively',1.4,1.18],['Warm',.96,1.2]];
 const priority=['Nigel','Gwen','George','Sue','Paul','Caroline','Lesley'];
 const names=()=>{
   const list=s?.players?.map(p=>p.name) || AI_NAMES;
   return [...new Set(list)].sort((a,b)=>(priority.indexOf(a)+1||99)-(priority.indexOf(b)+1||99)||a.localeCompare(b,'en'));
 };
 const uid=v=>JSON.stringify([v.voiceURI,v.name,v.lang]);
 const english=v=>/^en([-_]|$)/i.test(v.lang);
 const score=v=>(/^en[-_]gb/i.test(v.lang)?0:english(v)?2:4)+(v.localService?0:1);
 function voices(){
   if(!available)return [];
   return [...new Map(synth.getVoices().map(v=>[uid(v),v])).values()]
     .sort((a,b)=>score(a)-score(b)||a.name.localeCompare(b.name,'en'));
 }
 function resolve(list,options,all){
   const pool=all.filter(english), used=new Set(), out=new Map();
   for(const n of list){
     const opt=options[key(n)]||{};
     const voice=all.find(v=>uid(v)===opt.voice);
     if(voice)used.add(uid(voice));
     out.set(n,{voice,muted:opt.voice==='mute',tone:opt.tone});
   }
   const preferred={Nigel:'Ryan',Gwen:'Hazel',George:'George',Sue:'Susan',Paul:'Thomas',Caroline:'Libby',Lesley:'Sonia'};
   for(const [name,item] of out){
     if(item.muted||item.voice||!Object.hasOwn(preferred,name))continue;
     const match=pool.find(v=>!used.has(uid(v))&&v.name.split(/[^a-z]+/i).includes(preferred[name]));
     if(match){item.voice=match;used.add(uid(match))}
   }
   let reused=0;
   for(const [n,item] of out){
     if(item.muted)continue;
     if(!item.voice && pool.length)item.voice=pool.find(v=>!used.has(uid(v)))||pool[reused++%pool.length];
     if(item.voice)used.add(uid(item.voice));
     const extra=list.filter(x=>!priority.includes(x));
     const free=tones.map((_,i)=>i).filter(i=>!list.includes(priority[i]));
     const idx=priority.includes(n)?priority.indexOf(n):free[extra.indexOf(n)];
     item.style=tones[item.tone]||tones[pool.length>=list.length?0:idx%tones.length];
   }
   return out;
 }
 function speak(text,name,options=prefs.players||{},list=names(),report=()=>{}){
   if(!available)return report('Speech is unavailable in this browser.');
   try{
     const item=resolve(list,options,voices()).get(name);
     if(!item||item.muted)return;
     const msg=new SpeechSynthesisUtterance(text);
     if(item.voice)msg.voice=item.voice;
     msg.lang=item.voice?.lang||'en-GB';
     msg.pitch=item.style[1];msg.rate=item.style[2];
     msg.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))report('This voice could not play. Try another voice.')};
     synth.cancel();synth.speak(msg);
   }catch{report('Voice playback failed. Try another voice.')}
 }
 function settings(){
   const list=names(), draft={...prefs.players};
   for(const n of list)draft[key(n)]={...draft[key(n)]};
   const rows=$('voiceRows'),status=$('voiceNote');
   function refresh(){
     const all=voices(),assigned=resolve(list,draft,all);
     status.textContent=!available?'Speech is unavailable in this browser.':
       all.filter(english).length<list.length?'Some players share a voice. Different pitches and speeds help distinguish them.':'Automatic assigns different English voices. Choices are saved on this device.';
     rows.replaceChildren();
     if(!available)return;
     for(const name of list){
       const item=assigned.get(name),opt=draft[key(name)];
       const row=document.createElement('div');row.className='voiceRow';
       row.innerHTML='<strong>'+esc(name)+'</strong><select></select><select></select><button type="button">Test</button>';
       const [v,t]=row.querySelectorAll('select'),btn=row.querySelector('button');
       v.setAttribute('aria-label',name+' voice');t.setAttribute('aria-label',name+' tone');
       btn.setAttribute('aria-label','Test '+name);
       v.add(new Option('Auto · '+(!opt.voice&&item.voice?item.voice.name.replace(/^Microsoft /,'').split(' Online')[0].split(' - ')[0]:'English'),''));
       v.add(new Option('Muted','mute'));
       for(const voice of all)v.add(new Option(voice.name+' ('+voice.lang+')',uid(voice)));
       if(opt.voice&&!item.voice&&!item.muted)v.add(new Option('Unavailable · using Auto',opt.voice));
       v.value=opt.voice||'';
       t.add(new Option('Auto'+(opt.tone==null&&item.style?' · '+item.style[0]:''),''));
       tones.forEach(([label],i)=>t.add(new Option(label,String(i))));
       t.value=opt.tone??'';
       t.disabled=btn.disabled=item.muted;
       v.onchange=()=>{opt.voice=v.value;refresh()};
       t.onchange=()=>{opt.tone=t.value===''?null:Number(t.value);refresh()};
       btn.onclick=()=>speak('Queen of hearts',name,draft,list,text=>status.textContent=text);
       rows.append(row);
     }
   }
   refresh();
   synth?.addEventListener?.('voiceschanged',refresh);
   panel.addEventListener('close',()=>{synth?.removeEventListener?.('voiceschanged',refresh);synth?.cancel()},{once:true});
   return ()=>{prefs.players=draft};
 }
 if(available)synth.getVoices();
 return {settings,speak};
})();
