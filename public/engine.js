  const SUITS = ["S","H","D","C"]; // Spades, Hearts, Diamonds, Clubs
  const AI_NAMES = ["Gwen","Lesley","George","Sue","Caroline","Paul","Nigel"];
  const isRedSuit = (s) => (s==="H" || s==="D");
  const suitGlyph = (s) => s==="S" ? "♠" : s==="H" ? "♥" : s==="D" ? "♦" : "♣";
  const rankLabel = (r) => r===1 ? "A" : r===11 ? "J" : r===12 ? "Q" : r===13 ? "K" : String(r);
  const cardLabel = (c) => rankLabel(c.rank) + suitGlyph(c.suit);
  function suitWordLower(s){
    return (s==="S") ? "spades" : (s==="H") ? "hearts" : (s==="D") ? "diamonds" : "clubs";
  }

  function rankWordLower(r){
    if (r===1) return "ace";
    if (r===11) return "jack";
    if (r===12) return "queen";
    if (r===13) return "king";
    if (r===10) return "ten"; // allows ten.mp3
    return String(r);
  }

function initials(name){
    try{
      const parts = String(name||"").trim().split(/\s+/).filter(Boolean);
      if (!parts.length) return "";
      if (parts.length===1) return parts[0].slice(0,2).toUpperCase();
      return (parts[0][0] + parts[parts.length-1][0]).toUpperCase();
    } catch(e){ return ""; }
  }
function compareCard(a,b){
    if (a.rank !== b.rank) return a.rank - b.rank;
    const o = (s) => s==="C"?0 : s==="D"?1 : s==="H"?2 : 3;
    return o(a.suit) - o(b.suit);
  }
  function sortHand(hand){
    // Suit order: Hearts, Clubs, Diamonds, Spades
    const suitOrder = { "H": 0, "C": 1, "D": 2, "S": 3 };

    function rankNum(c){
      // Cards are stored as { suit: "S|H|D|C", rank: 1..13 }
      if (c && typeof c.rank === "number") return c.rank;
      const rt = (c && c.rank) ? String(c.rank) : "";
      if (rt==="A") return 1;
      if (rt==="J") return 11;
      if (rt==="Q") return 12;
      if (rt==="K") return 13;
      const n = parseInt(rt, 10);
      return isNaN(n) ? 0 : n;
    }

    return hand.slice().sort(function(a,b){
      const sa = suitOrder[a.suit];
      const sb = suitOrder[b.suit];
      if (sa !== sb) return (sa===undefined?99:sa) - (sb===undefined?99:sb);
      return rankNum(a) - rankNum(b);
    });
  }

  function shuffle(arr){
    const a = arr.slice();
    for (let i=a.length-1;i>0;i--){
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function makeDeck(){
    const d=[];
    for (const s of SUITS){
      for (let r=1;r<=13;r++) d.push({suit:s, rank:r});
    }
    return d;
  }
  function lowestCardIndex(hand){
    let best=0;
    for (let i=1;i<hand.length;i++) if (compareCard(hand[i], hand[best])<0) best=i;
    return best;
  }
function countQueens(hand){
  let q = 0;
  for (let i=0;i<hand.length;i++){
    if (hand[i] && hand[i].rank === 12) q++;
  }
  return q;
}

function bestRunLen(hand){
  const bySuit = {S:[],H:[],D:[],C:[]};
  for (let i=0;i<hand.length;i++){
    const c = hand[i];
    if (!c) continue;
    bySuit[c.suit].push(c.rank);
  }
  let best = 1;
  for (const s of ["S","H","D","C"]){
    const ranks = bySuit[s].slice().sort(function(a,b){ return a-b; });
    let streak = 1;
    for (let i=1;i<ranks.length;i++){
      if (ranks[i] === ranks[i-1] + 1) streak++;
      else streak = 1;
      if (streak > best) best = streak;
    }
  }
  return best;
}

function outScore(hand){
  let sum = 0;
  for (let i=0;i<hand.length;i++){
    sum += hand[i].rank;
  }
  const avg = hand.length ? (sum / hand.length) : 99;
  return (20 - avg);
}

function chooserScore(hand){
  const q = countQueens(hand);     // priority 1: Queens
  const runL = bestRunLen(hand);   // priority 2: Run length
  const out = outScore(hand);      // priority 3: Out potential
  return (q * 1000000) + (runL * 1000) + out;
}

// --------------------------
  // Game State
  // --------------------------
    function createInitialState(playerCount, coins, bank, chooserSeat, humanProfile){
    // Persistent match state (coins + accumulating pots)
    if (!coins || !coins.length){
      coins = Array.from({length: playerCount}, () => 500);
    } else {
      coins = coins.slice(0, playerCount);
      while (coins.length < playerCount) coins.push(500);
    }

    if (!bank){
      bank = { out: 0, queen: 0, run: 0 };
    } else {
      bank = { out: (bank.out||0), queen: (bank.queen||0), run: (bank.run||0) };
    }

    chooserSeat = (typeof chooserSeat === "number") ? chooserSeat : 0;
    chooserSeat = ((chooserSeat % playerCount) + playerCount) % playerCount;

    humanProfile = humanProfile || {};
    const humanName = (humanProfile.name ? String(humanProfile.name) : "Player").trim() || "Player";
    const humanAvatarKey = humanProfile.avatarKey ? String(humanProfile.avatarKey) : null;

    const aiPool = AI_NAMES.filter(function(nm){ return String(nm) !== String(humanName); });

    // Ante: 3 coins per player per game (1 to each pot). Queen + Run pots can carry over.
    for (let pid=0; pid<playerCount; pid++){
      let pay = 3;
      if (coins[pid] < pay) pay = Math.max(0, coins[pid]);
      coins[pid] -= pay;

      if (pay >= 1) bank.out  += 1;
      if (pay >= 2) bank.queen += 1;
      if (pay >= 3) bank.run  += 1;
    }

    const deck = shuffle(makeDeck());

    // Centre card is a random card from the deck (not first or last)
    const centreIndex = 1 + Math.floor(Math.random() * Math.max(1, deck.length - 2));
    const centreCard = deck.splice(centreIndex, 1)[0]; // removed from deck

    // The chooser gets TWO full hands to choose from, so total hands = (playerCount-1) + 2 = playerCount + 1
    const deckLen = deck.length;

// Hand sizing:
// - Non-chooser players get (chooserSize - 1) cards
// - Chooser is dealt TWO option hands of chooserSize cards, then picks one
// This gives the chooser a small advantage when the deck does not split evenly.
// Example: 6 players => 5 players x 7 cards + (Hand A 8 cards + Hand B 8 cards) = 51 cards (centre removed).
const chooserSize = Math.floor((deckLen + (playerCount - 1)) / (playerCount + 1));
const otherSize = Math.max(0, chooserSize - 1);

    const players = [];
    for (let i=0;i<playerCount;i++){
      players.push({
        id:i,
        name: (i===0 ? humanName : ((i-1) < aiPool.length ? aiPool[i-1] : ("AI " + i))),
        avatarKey: (i===0 ? humanAvatarKey : null),
        isHuman: i===0,
        hand: [],       // chooser stays empty until choose
        outAtPlay: null,
        handChoice: null
      });
    }

    // Build two distinct option hands for chooser
    const handA = sortHand(deck.splice(0, chooserSize));
    const handB = sortHand(deck.splice(0, chooserSize));

    // Deal one hand to everyone else (including human if not chooser)
    const dealt = [];
    for (let pid=0; pid<playerCount; pid++){
      if (pid === chooserSeat){
        dealt.push([]); // chosen later
      } else {
        dealt.push(sortHand(deck.splice(0, otherSize)));
      }
    }

    // Dealing animation: all non-chooser players in order, then Hand A, then Hand B
    const queue = [];
    const maxRounds = Math.max(chooserSize, otherSize);
    for (let r=0; r<maxRounds; r++){
      for (let pid=0; pid<playerCount; pid++){
        if (pid === chooserSeat) continue;
        if (r < dealt[pid].length){
          queue.push({pid: pid, card: dealt[pid][r], pile: "hand"});
        }
      }
      if (r < handA.length) queue.push({pid: chooserSeat, card: handA[r], pile: "A"});
      if (r < handB.length) queue.push({pid: chooserSeat, card: handB[r], pile: "B"});
    }

    // First to act is the player to the LEFT of the chooser/dealer (the seat with the double-hand).
    // With our seat ordering (playerId increases counter‑clockwise around the table), “left” is +1.
    const firstToAct = (chooserSeat + 1) % playerCount;

return {
      players,
      turnPlayerId: firstToAct,
      chooserSeat: chooserSeat,

      // Opposite-colour forced lead (set when run stops)
      mustPlayLowest: false,
      mustPlayOppColor: null, // "red" | "black" | null

      currentSuit: null,
      lastCard: null,
      centreCard,
      centreRevealed: false,
      playIndex: 0,

      pots: { outWinnerId:null, queenSuit:null, queenWinnerId:null, runWinnerId:null },
      run: { playerId:null, suit:null, lastRank:null, length:0, lastPlayIndex:-1 },
      history: [],
      queenReveal: null,


      // Per-player visual badges (persist for the round)
      badges: Array.from({length: playerCount}, () => ({ queen: false, queenSuits: [], run:false, runSuit:null, runSeq:null })),

      // persistent match economy
      coins: coins,
      bank: bank,

      phase: "dealing",
      handOptions: [handA, handB],
      chosenHand: null,
      handPiles: { A: [], B: [] },

      dealAnim: { queue: queue, idx: 0, active: null, lastAt: 0, delayMs: 55, cardsPer: maxRounds }
    };
  }

  function legalMoveIndices(state, player){
    const hand = player.hand;
    if (!hand.length) return [];

    // If this player is required to lead with lowest (after run stops)
    // NEW RULE: must be the opposite colour of the last card played (red vs black), if possible.
    if (state.mustPlayLowest && state.turnPlayerId === player.id){
      const want = state.mustPlayOppColor; // "red" | "black" | null
      let candidateIdx = [];
      if (want === "red" || want === "black"){
        for (let i=0;i<hand.length;i++){
          const red = isRedSuit(hand[i].suit);
          if ((want === "red" && red) || (want === "black" && !red)){
            candidateIdx.push(i);
          }
        }
      }
      if (want !== "red" && want !== "black"){
        const lowIdx = lowestCardIndex(hand);
        const low = hand[lowIdx];
        const res=[];
        for (let i=0;i<hand.length;i++){
          if (hand[i].rank === low.rank) res.push(i);
        }
        return res;
      }

      // If no opposite-colour cards exist, there is no legal move: we will "knock"
      // so the next clockwise player plays their lowest card of the required colour.
      if (!candidateIdx.length){
        return [];
      }

// Choose the lowest rank among the opposite-colour cards (allow ties)
      let bestRank = hand[candidateIdx[0]].rank;
      for (let k=1;k<candidateIdx.length;k++){
        const idx = candidateIdx[k];
        if (hand[idx].rank < bestRank) bestRank = hand[idx].rank;
      }
      const res=[];
      for (let k=0;k<candidateIdx.length;k++){
        const idx = candidateIdx[k];
        if (hand[idx].rank === bestRank) res.push(idx);
      }
      return res;
    }

    // If a run is active, ONLY the owner of the exact-next card may play.
    if (state.currentSuit !== null && state.lastCard !== null){
      const needSuit = state.currentSuit;
      const needRank = state.lastCard.rank + 1;
      if (needRank <= 13){
        for (let i=0;i<hand.length;i++){
          if (hand[i].suit === needSuit && hand[i].rank === needRank){
            return [i];
          }
        }
      }
      // No one can continue => run stops and last player leads lowest (set elsewhere)
      return [];
    }

    // New lead => must play lowest card (choose if multiple equal rank)
    const lowIdx = lowestCardIndex(hand);
    const low = hand[lowIdx];
    const res=[];
    for (let i=0;i<hand.length;i++){
      if (hand[i].rank === low.rank) res.push(i);
    }
    return res;
  }

  function findNextRequired(state){
    // Returns who holds the exact next card for the current run (same suit, rank+1)
    if (state.currentSuit === null || state.lastCard === null) return null;
    const needSuit = state.currentSuit;
    const needRank = state.lastCard.rank + 1;
    if (needRank > 13) return null;

    for (let pid=0; pid<state.players.length; pid++){
      const hand = state.players[pid].hand;
      for (let i=0;i<hand.length;i++){
        const c = hand[i];
        if (c.suit === needSuit && c.rank === needRank){
          return { playerId: pid, index: i, card: c };
        }
      }
    }
    return null;
  }

  function findCurrentQueenHolder(state, suit){
    for (let pid=0; pid<state.players.length; pid++){
      const hand = state.players[pid].hand;
      for (let i=0;i<hand.length;i++){
        const c = hand[i];
        if (c.suit===suit && c.rank===12) return pid;
      }
    }
    return null;
  }

  function findQueenPlayOwner(state, suit){
    for (const e of state.history){
      if (e.card.suit===suit && e.card.rank===12) return e.playerId;
    }
    return null;
  }

  function updateRunPot(state, playerId, played){
    if (state.pots.runWinnerId !== null) return;
    const r = state.run;

    const interrupted = (r.lastPlayIndex !== state.playIndex - 1);
    const differentPlayer = (r.playerId !== null && r.playerId !== playerId);
    const differentSuit = (r.suit !== null && r.suit !== played.suit);

    if (r.playerId===null || interrupted || differentPlayer || differentSuit){
      r.playerId = playerId;
      r.suit = played.suit;
      r.lastRank = played.rank;
      r.length = 1;
      r.lastPlayIndex = state.playIndex;
      return;
    }

    if (r.lastRank !== null && played.rank === r.lastRank + 1){
      r.length++;
      r.lastRank = played.rank;
      r.lastPlayIndex = state.playIndex;
      if (r.length >= 3) state.pots.runWinnerId = playerId;
      return;
    }

    r.playerId = playerId;
    r.suit = played.suit;
    r.lastRank = played.rank;
    r.length = 1;
    r.lastPlayIndex = state.playIndex;
  }

  function applyMove(state, playerId, handIndex){
    const p = state.players[playerId];
    const card = p.hand[handIndex];
    
p.hand.splice(handIndex,1);

    // once a card is played, the "must play lowest" requirement clears
    if (state.turnPlayerId === playerId){
      state.mustPlayLowest = false;
      state.mustPlayOppColor = null;
    }

    state.playIndex += 1;

    // If no active run, this card starts a new run
    if (state.currentSuit === null || state.lastCard === null){
      state.currentSuit = card.suit;
      state.lastCard = card;
      state._justChangedSuit = true;
    } else {
      // Active run: exact-next
      state.lastCard = card;
    }

    state.history.push({playerId, card});
    updateRunPot(state,playerId,card);
    if(!p.hand.length){
      state.pots.outWinnerId=playerId;
      state.phase='reveal';
      return;
    }
    // Determine next required card owner (safe: scans hands only)
    const nxt = findNextRequired(state);

    if (nxt){
      state.turnPlayerId = nxt.playerId;
      return;
    }

    // Run stops (next card not in any hand). Last player must lead lowest next.
    // NEW RULE: that forced lowest lead must be the opposite colour of the last card played, if possible.
    state.currentSuit = null;
    state.lastCard = null;

    state.turnPlayerId = playerId;
    state.mustPlayLowest = true;

    const lastWasRed = isRedSuit(card.suit);
    state.mustPlayOppColor = lastWasRed ? "black" : "red";

}
  function chooseAIMove(state, playerId, difficulty){
    const p = state.players[playerId];
    const legal = legalMoveIndices(state, p);
    if (legal.length===1) return legal[0];

    const hand = p.hand;
    if (difficulty==="basic"){
      return pickLowestIndex(hand, legal);
    }

    // Standard heuristics
    const wantsOut = hand.length <= 3 && state.pots.outWinnerId===null;
    if (wantsOut) return pickLowestIndex(hand, legal);

    const centreUnknown = !state.centreRevealed;

    let best = legal[0];
    let bestScore = -1e9;

    for (const idx of legal){
      const c = hand[idx];
      let score = 0;

      // shed lower ranks
      score += (14 - c.rank);

      // avoid queens before reveal
      if (centreUnknown && c.rank===12) score -= 20;

      // if queen suit revealed and pot open, prefer winning queen pot
      if (state.centreRevealed && state.pots.queenSuit && state.pots.queenWinnerId===null){
        if (c.rank===12 && c.suit===state.pots.queenSuit) score += 60;
      }

      // try extend run if possible
      if (state.pots.runWinnerId===null){
        const r = state.run;
        const canExtend =
          r.playerId===playerId &&
          r.suit===c.suit &&
          r.lastRank!==null &&
          c.rank===r.lastRank+1 &&
          r.lastPlayIndex===state.playIndex-1;
        if (canExtend) score += 40;
      }

      if (score>bestScore){
        bestScore = score;
        best = idx;
      }
    }

    return best;
  }

  function pickLowestIndex(hand, indices){
    let best=indices[0];
    for (const idx of indices){
      if (hand[idx].rank < hand[best].rank) best = idx;
    }
    return best;
  }
  // --------------------------
  // Knocking (forced opposite-colour lead fallback)
  // --------------------------

function deal(n,profile,previous,network=false){
 const s=createInitialState(n,previous?.coins,previous?.bank,previous?(previous.chooserSeat+1)%n:0,profile);
 s.round=(previous?.round||0)+1;
 for(const item of s.dealAnim.queue) if(item.pile==='hand') s.players[item.pid].hand.push(item.card);
 delete s.dealAnim;
 s.phase='choose';
 if(s.chooserSeat && !(network && typeof network==="function" && network(s.chooserSeat))) choose(s,Number(chooserScore(s.handOptions[1])>chooserScore(s.handOptions[0])));
 return s;
}
function choose(s,i){
 s.players[s.chooserSeat].hand=s.handOptions[i];
 s.handOptions=[];
 s.phase='play';
}
function knock(s){
 s.knock=false;
 if(!s.mustPlayOppColor)return;
 const first=s.turnPlayerId;
 for(let i=0;i<s.players.length;i++){
   s.turnPlayerId=(first+i)%s.players.length;
   if(legalMoveIndices(s,s.players[s.turnPlayerId]).length){s.knock=i>0;return}
 }
 s.turnPlayerId=first;
 s.mustPlayOppColor=null;
}
const pots=['out','queen','run'];
function settle(s){
 if(s.phase!=='reveal')return;
 s.centreRevealed=true;
 s.pots.queenSuit=s.centreCard.suit;
 s.pots.queenWinnerId=findQueenPlayOwner(s,s.pots.queenSuit);
 s.awards={...s.bank};
 for(const pot of pots){
   const id=s.pots[pot+'WinnerId'];
   if(id!==null){s.coins[id]+=s.bank[pot];s.bank[pot]=0}
 }
 s.phase='results';
}

if(typeof module!=="undefined")module.exports={deal,choose,knock,applyMove,legalMoveIndices,chooseAIMove,settle,AI_NAMES,findCurrentQueenHolder};
 
// Build the visible record only from cards already played, in viewer seat order.
function playedMarks(history,id,winner,detail=false){
 const queens=[],runs=[];
 let streak=0,prev;
 for(const e of history){
   if(e.playerId!==id){streak=0;continue}
   const c=e.card;
   if(c.rank===12)queens.push(c);
   streak=streak && prev.suit===c.suit && prev.rank+1===c.rank ? streak+1 : 1;
   if(streak===3)runs.push({start:c.rank-2,end:c.rank,suit:c.suit});
   if(streak>3)runs[runs.length-1].end=c.rank;
   prev=c;
 }
 if(!queens.length&&!runs.length)return '';
 const q=queens.map(c=>'<b class="queenMark '+(isRedSuit(c.suit)?'ruby':'ink')+'" aria-label="Queen of '+suitWordLower(c.suit)+'">'+cardLabel(c)+'</b>').join('');
 const seq=r=>rankLabel(r.start)+'–'+rankLabel(r.end)+suitGlyph(r.suit);
 const run=runs.length?'<b class="runMark '+(winner===id?'won':'')+'">'+(detail?runs.map(seq).join(' · '):'RUN')+(winner===id?' ★':'')+'</b>':'';
 return '<div class="marks'+(detail?' details':'')+'" title="'+[...queens.map(cardLabel),...runs.map(seq)].join(' · ')+(winner===id?' — Run pot winner':'')+'">'+q+run+'</div>';
}

// Profile photos are resized locally before they leave the device.
const photoMap=new Map();
let picked='',pickNumber=0,clearPick=()=>{};
function photoPicker(input,start){
 const wrap=document.createElement('div');
 wrap.className='photoPick';
 wrap.innerHTML='<div class="row"><img hidden alt="Photo preview"><button type="button" class="choosePhoto">Choose photo</button><button hidden type="button" class="removePhoto">Remove</button><input hidden type="file" accept="image/jpeg,image/png,image/webp"></div><div role="status"></div>';
 input.closest('.row').after(wrap);
 const file=wrap.querySelector('input'),preview=wrap.querySelector('img'),remove=wrap.querySelector('.removePhoto'),button=wrap.querySelector('.choosePhoto'),status=wrap.querySelector('[role]');
 button.onclick=()=>file.click();
 clearPick=()=>{
  pickNumber++;picked='';file.value='';start.disabled=false;remove.hidden=preview.hidden=true;
  preview.removeAttribute('src');button.textContent='Choose photo';
  status.textContent=input.id==='who'?'Optional. Everyone at the table can see your photo.':'Optional. Use a JPG, PNG or WebP image.';
  input.oninput();
 };
 remove.onclick=clearPick;clearPick();
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  const request=++pickNumber;
  const url=URL.createObjectURL(f);
  start.disabled=true;status.textContent='Preparing photo…';
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>20*1024*1024)throw Error();
   const img=new Image();img.src=url;await img.decode();
   if(request!==pickNumber||!wrap.isConnected)return;
   const side=Math.min(img.naturalWidth,img.naturalHeight);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=144;
   const g=canvas.getContext('2d');
   g.fillStyle='#09352c';g.fillRect(0,0,144,144);g.imageSmoothingQuality='high';
   g.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,144,144);
   picked=canvas.toDataURL('image/jpeg',.82);
   if(!picked.startsWith('data:image/jpeg;base64,')||picked.length>=49000)throw Error();
   preview.src=picked;remove.hidden=preview.hidden=false;button.textContent='Change photo';
   status.textContent=input.id==='who'?'Only this cropped preview is shared with the table.':'Your photo is ready.';
   input.oninput()
  }catch{
   if(request===pickNumber){clearPick();status.textContent='Choose a JPG, PNG or WebP up to 20 MB.'}
  }finally{
   URL.revokeObjectURL(url);
   if(request===pickNumber){file.value='';start.disabled=false}
  }
 }
}

// Touch tablets, including iPadOS in desktop browsing mode.
if(typeof document!=='undefined'){
 const tabletSize=matchMedia('(min-width:680px) and (max-width:1450px) and (min-height:530px)');
 function fitTablet(){
  const touch=navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches;
  document.documentElement.classList.toggle('tablet',touch&&tabletSize.matches);
 }
 fitTablet();
 window.addEventListener('resize',fitTablet);
}
