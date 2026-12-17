// ── VERBAL POOL ────────────────────────────────────────────
var POOL = { cr: [], rc: [] };
var chunksLoaded = 4; // demo: single sample bank, nothing else to load
function ingestChunk(c) {
  POOL.cr = POOL.cr.concat(c.cr||[]);
  POOL.rc = POOL.rc.concat(c.rc||[]);
  updatePoolLabel();
}
ingestChunk(QB_CHUNK_0);
function updatePoolLabel() {
  var el=$('pool-label'), dot=$('pool-dot');
  if(!el) return;
  var qT=(typeof QUANT_BANK!=='undefined'?QUANT_BANK.length:0);
  var dT=(typeof DS_BANK!=='undefined'?DS_BANK.length:0);
  el.textContent=POOL.cr.length+' CR · '+POOL.rc.length+' RC · '+qT+' Quant · '+dT+' DS';
  if(chunksLoaded>=4) dot.className='pool-dot done';
}
function loadChunk(n) {
  var s=document.createElement('script'); s.src='qb'+n+'.js';
  s.onload=function(){
    var v=window['QB_CHUNK_'+n];
    if(v){ingestChunk(v);chunksLoaded++;}
    if(n<3) setTimeout(function(){loadChunk(n+1);},200);
  };
  document.head.appendChild(s);
}
// demo: no further question chunks

// Demo section sizes (the full tool uses 23 verbal / 21 quant questions, 45 minutes each)
var VERBAL_Q=8, QUANT_Q=10, VERBAL_SECS=12*60, QUANT_SECS=15*60;

// ── UTILS ──────────────────────────────────────────────────
var LS='gmat_demo_v1', LS_USED='gmat_demo_used_v1';
function ld()  { try{return JSON.parse(localStorage.getItem(LS))||[];}catch(e){return[];} }
function sv(a) { localStorage.setItem(LS,JSON.stringify(a)); }
function $(i)  { return document.getElementById(i); }
function esc(s){ if(!s)return''; return(''+s).replace(/&/g,'&amp;').replace(/\x3c/g,'&lt;').replace(/\x3e/g,'&gt;').replace(/"/g,'&quot;'); }
function ft(s) { var m=Math.floor(s/60),sc=s%60; return(''+m).padStart(2,'0')+':'+(''+sc).padStart(2,'0'); }
function fd(ts){ return new Date(ts).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
function toast(msg,t){ var el=$('toast'); el.textContent=msg; el.className='toast '+(t||'s')+' on'; setTimeout(function(){el.classList.remove('on');},3000); }
function vw(id){ document.querySelectorAll('.view').forEach(function(v){v.classList.remove('active');}); $(id).classList.add('active'); }
function shuf(a){ var b=a.slice(); for(var i=b.length-1;i>0;i--){var j=(Math.random()*(i+1))|0;var x=b[i];b[i]=b[j];b[j]=x;} return b; }
function Mo(id){ $(id).classList.add('on'); }
function Mc(id){ $(id).classList.remove('on'); }
function pct(s,t){ return t?Math.round(s/t*100):0; }

// ── USED TRACKING ──────────────────────────────────────────
// Committed used (saved to localStorage) — only written on finalSubmit
var usedCR={}, usedRC={}, usedQ={}, usedDS={};
// Pending used — set when a session is built, committed on submit, discarded on exit
var pendCR={}, pendRC={}, pendQ={}, pendDS={};

function loadUsed(){
  try{
    var u=JSON.parse(localStorage.getItem(LS_USED));
    if(u){usedCR=u.cr||{};usedRC=u.rc||{};usedQ=u.q||{};usedDS=u.ds||{};}
  }catch(e){}
}
function saveUsed(){ localStorage.setItem(LS_USED,JSON.stringify({cr:usedCR,rc:usedRC,q:usedQ,ds:usedDS})); }
function commitPending(){
  Object.assign(usedCR,pendCR); Object.assign(usedRC,pendRC);
  Object.assign(usedQ,pendQ);   Object.assign(usedDS,pendDS);
  saveUsed(); clearPending();
}
function clearPending(){ pendCR={}; pendRC={}; pendQ={}; pendDS={}; }
loadUsed();

// ── QUANT TOPIC DEFINITIONS ────────────────────────────────
var QUANT_TOPICS=[
  {id:'Number Theory',                label:'Number Theory',              weight:0.20},
  {id:'Algebra & Exponents',          label:'Algebra & Exponents',        weight:0.18},
  {id:'Percentages',                  label:'Percentages',                weight:0.13},
  {id:'Ratios & Proportions',         label:'Ratios & Proportions',       weight:0.10},
  {id:'General Arithmetic',           label:'General Arithmetic',         weight:0.10},
  {id:'Statistics',                   label:'Statistics',                 weight:0.10},
  {id:'Inequalities & Absolute Value',label:'Inequalities & Abs. Value',  weight:0.08},
  {id:'Permutations & Combinations',  label:'P&C & Probability',          weight:0.07},
  {id:'Coordinate Geometry',          label:'Coordinate Geometry',        weight:0.05},
];
var PROB_TOPIC='Probability', PC_BUCKET='Permutations & Combinations';
function qBucket(q){ return q.topic===PROB_TOPIC?PC_BUCKET:q.topic; }

// ── TOPIC SELECTOR ────────────────────────────────────────
function buildTopicGrid(gridId){
  var grid=$(gridId);
  if(!grid||typeof QUANT_BANK==='undefined') return;
  var counts={};
  QUANT_BANK.forEach(function(q){ var t=qBucket(q); counts[t]=(counts[t]||0)+1; });
  grid.innerHTML=QUANT_TOPICS.map(function(t){
    var c=counts[t.id]||0;
    return '<label class="topic-check">'
      +'<input type="checkbox" value="'+esc(t.id)+'" onchange="App.onTopicChange(\''+gridId+'\')">'
      +'<div><div class="topic-check-name">'+esc(t.label)+'</div>'
      +'<div class="topic-check-count">'+c+' questions</div>'
      +'<div class="topic-check-weight">GMAT FE: '+(t.weight*100|0)+'%</div>'
      +'</div></label>';
  }).join('');
}

function getSelectedTopics(gridId){
  var sel=[];
  document.querySelectorAll('#'+gridId+' input[type=checkbox]').forEach(function(b){if(b.checked)sel.push(b.value);});
  return sel;
}

// ── QUESTION BUILDERS ─────────────────────────────────────
function buildVerbalTest(){
  // Exclude both committed and pending
  var availRC=POOL.rc.filter(function(p,i){return !usedRC[i]&&!pendRC[i];});
  if(availRC.length<1){pendRC={};availRC=POOL.rc.filter(function(p,i){return !usedRC[i];});}
  if(availRC.length<1){usedRC={};pendRC={};availRC=POOL.rc.slice();}
  var passages=shuf(availRC).slice(0,1);
  var rcCount=passages.reduce(function(s,p){return s+p.qs.length;},0);
  var crCount=VERBAL_Q-rcCount;
  var availCR=POOL.cr.filter(function(q,i){return !usedCR[i]&&!pendCR[i];});
  if(availCR.length<crCount){pendCR={};availCR=POOL.cr.filter(function(q,i){return !usedCR[i];});}
  if(availCR.length<crCount){usedCR={};pendCR={};availCR=POOL.cr.slice();}
  var cr=shuf(availCR).slice(0,crCount);
  // Mark as pending (not committed until submit)
  passages.forEach(function(p){var i=POOL.rc.indexOf(p);if(i>=0)pendRC[i]=1;});
  cr.forEach(function(q){var i=POOL.cr.indexOf(q);if(i>=0)pendCR[i]=1;});
  var questions=[],crIdx=0,crPB=Math.floor(crCount/4),rem=crCount%4;
  function pushCR(n){for(var i=0;i<n&&crIdx<cr.length;i++,crIdx++){var q=cr[crIdx];questions.push({type:'CR',q:q.q,o:q.o,a:q.a,e:q.e||'',pass:null});}}
  passages.forEach(function(passage,pi){
    pushCR(crPB+(pi<rem?1:0));
    passage.qs.forEach(function(q){questions.push({type:'RC',q:q.q,o:q.o,a:q.a,e:q.e||'',pass:passage.p});});
  });
  while(crIdx<cr.length){var q=cr[crIdx++];questions.push({type:'CR',q:q.q,o:q.o,a:q.a,e:q.e||'',pass:null});}
  return questions;
}

function buildQuantTest(selTopics,weighted,total){
  total=total||21;
  if(typeof QUANT_BANK==='undefined') return [];
  var pool=[];
  function availFor(tid){
    return QUANT_BANK.filter(function(q){return qBucket(q)===tid&&!usedQ[q.id]&&!pendQ[q.id];});
  }
  function resetTopic(tid){
    QUANT_BANK.forEach(function(q){if(qBucket(q)===tid){delete pendQ[q.id];delete usedQ[q.id];}});
  }
  if(weighted&&selTopics.length===QUANT_TOPICS.length){
    var alloc={},rem=total;
    QUANT_TOPICS.forEach(function(t,i){
      var n=i===QUANT_TOPICS.length-1?rem:Math.round(t.weight*total);
      alloc[t.id]=n; rem-=n;
    });
    QUANT_TOPICS.forEach(function(t){
      var n=alloc[t.id]||0; if(!n) return;
      var av=availFor(t.id);
      if(av.length<n){resetTopic(t.id);av=availFor(t.id);}
      shuf(av).slice(0,n).forEach(function(q){pool.push(q);});
    });
  } else {
    selTopics.forEach(function(tid){
      var av=availFor(tid);
      if(!av.length){resetTopic(tid);av=availFor(tid);}
      av.forEach(function(q){pool.push(q);});
    });
    pool=shuf(pool).slice(0,total);
  }
  pool.forEach(function(q){pendQ[q.id]=1;});
  return pool.map(function(q){
    return {id:q.id,type:q.type,topic:q.topic,q:q.text||q.q,o:q.options||q.o,a:q.a,e:q.expl||q.e||'',pass:null};
  });
}

function buildDSTest(total){
  total=total||20;
  if(typeof DS_BANK==='undefined') return [];
  var avail=DS_BANK.filter(function(q){return !usedDS[q.id]&&!pendDS[q.id];});
  if(avail.length<total){pendDS={};avail=DS_BANK.filter(function(q){return !usedDS[q.id];});}
  if(avail.length<total){usedDS={};pendDS={};avail=DS_BANK.slice();}
  var sel=shuf(avail).slice(0,total);
  sel.forEach(function(q){pendDS[q.id]=1;});
  return sel.map(function(q){
    return {id:q.id,type:'DS',topic:q.topic,q:q.text||q.q,o:q.options||q.o,a:q.a,e:q.expl||q.e||'',pass:null};
  });
}

// ── SESSION STATE ─────────────────────────────────────────
var MODE='verbal', MOCK_STATE=null;
var Q=[], A={}, BK={}, TA={};
var cur=0, tmr=null, timeLeft=0, answersAtReview={};
var ansChanges=0, MAX_CHANGES=3, delIdx=-1;
var CRev=null, breakTmr=null;
var BACK_MODE='verbal'; // which sub-dash to return to after review

function launchSession(questions,mode,sectionName,totalSecs,backMode){
  Q=questions; A={}; BK={}; TA={}; cur=0; ansChanges=0; answersAtReview={};
  MODE=mode; timeLeft=totalSecs; BACK_MODE=backMode||'verbal';
  $('qn-total').textContent=Q.length;
  $('test-section-label').textContent='';
  $('section-bar-label').textContent=sectionName;
  $('mans-total').textContent=Q.length;
  $('rtbl-section-bar').textContent=sectionName+' — Question Review';
  clearInterval(tmr); startTimer(); showQ(0); vw('test');
}

// ── TIMER ─────────────────────────────────────────────────
function startTimer(){
  var tw=$('timer-wrap'),tt=$('tt');
  clearInterval(tmr);
  tmr=setInterval(function(){
    timeLeft--;
    tt.textContent=ft(timeLeft);
    tw.className='gmat-timer-inline'+(timeLeft<300?' danger':timeLeft<600?' warn':'');
    if(timeLeft<=0){clearInterval(tmr);Mo('mtime');}
  },1000);
  tt.textContent=ft(timeLeft);
}

// ── RENDER QUESTION ───────────────────────────────────────
function showQ(idx){
  cur=idx;
  if(!TA[idx]) TA[idx]=Date.now();
  $('qn').textContent=idx+1;
  var gc=$('gmat-content');
  gc.className='gmat-content'+(Q[idx].type==='RC'?' split':'');
  gc.innerHTML=buildQHtml(Q[idx],idx);

  // Reset footer to normal state
  navReset();

  var isLast=idx===Q.length-1;
  $('bn').style.display=isLast?'none':'inline-flex';
  $('submit-btn').style.display=isLast?'inline-flex':'none';
  $('next-hint').style.display=A[idx]?'none':'inline';

  // If already answered, Next is active; otherwise locked
  $('bn').dataset.locked=A[idx]?'0':'1';

  gc.querySelectorAll('.gmat-option').forEach(function(btn){
    btn.addEventListener('click',function(){
      if(A[idx]&&answersAtReview[idx]!==undefined){
        ansChanges++; $('rtbl-chg-disp').textContent=Math.max(0,MAX_CHANGES-ansChanges);
      }
      A[idx]=btn.dataset.opt;
      gc.querySelectorAll('.gmat-option').forEach(function(b){
        b.querySelector('.gmat-radio').className='gmat-radio'+(b===btn?' filled':'');
        b.classList.toggle('selected-review',b===btn);
      });
      $('bn').dataset.locked='0';
      $('next-hint').style.display='none';
      renderProgressStrip();
    });
  });

  if(A[idx]){
    gc.querySelectorAll('.gmat-option').forEach(function(b){
      if(b.dataset.opt===A[idx]){
        b.querySelector('.gmat-radio').className='gmat-radio filled';
        b.classList.add('selected-review');
      }
    });
  }

  var bb=gc.querySelector('.gmat-bookmark-btn');
  if(bb){
    renderBkmBtn(bb,!!BK[idx]);
    bb.addEventListener('click',function(){BK[idx]=BK[idx]?0:1;renderBkmBtn(bb,!!BK[idx]);renderProgressStrip();});
  }
  renderProgressStrip();
}

// Reset footer nav buttons to default state
function navReset(){
  $('bn').style.display='inline-flex';
  $('next-hint').style.display='none';
}

function renderBkmBtn(btn,active){
  btn.className='gmat-bookmark-btn'+(active?' bookmarked':'');
  btn.innerHTML='<svg width="12" height="14" viewBox="0 0 24 28" fill="'+(active?'#cc7700':'none')+'" stroke="'+(active?'#cc7700':'#999')+'" stroke-width="2"><path d="M4 2h16v24l-8-6-8 6z"/></svg>'+(active?'Bookmarked':'Bookmark');
}

// ── QUESTION HTML ─────────────────────────────────────────
function splitCR(text){
  var keyRe=/[.!?]\s+(Which of the following|Of the following|The argument|The reasoning|The conclusion|What (?:role|does|function|is)|How does|Why does|For the argument|The question (?:above|in)|The claim|The pattern of reasoning|In the argument|The answer to which|If (?:the statements|true,|the findings)|For both|Each of the following)/gi;
  var m,last=null;
  while((m=keyRe.exec(text))!==null) last=m;
  if(last&&last.index>20){
    var b=text.substring(0,last.index+1).trim(),s=text.substring(last.index+2).trim();
    if(b.length>20&&s.length>10) return[b,s];
  }
  var lq=text.lastIndexOf('?');
  if(lq>30){
    var bounds=[],sr=/[.!?]\s+/g,sm;
    while((sm=sr.exec(text.substring(0,lq)))!==null) bounds.push(sm);
    if(bounds.length){
      var lb=bounds[bounds.length-1];
      var b2=text.substring(0,lb.index+1).trim(),s2=text.substring(lb.index+lb[0].length).trim();
      if(b2.length>20&&s2.length>10) return[b2,s2];
    }
  }
  return[null,text];
}
function rCR(t,bold){
  if(!t) return'';
  if(bold) return t.replace(/\[([^\]]+)\]/g,function(_,w){return'<span style="font-weight:bold">'+esc(w)+'</span>';}).replace(/(?<!\[)[A-Za-z]+(?!\])/g,function(w){return esc(w);});
  return esc(t).replace(/\n/g,'<br>');
}
function optBtns(opts){
  var L=['A','B','C','D','E'];
  return (opts||[]).map(function(o,i){
    return'<button class="gmat-option" data-opt="'+L[i]+'"><div class="gmat-radio"></div><span>'+esc(o)+'</span></button>';
  }).join('');
}
function buildQHtml(q,idx){
  var L=['A','B','C','D','E'];
  if(q.type==='DS'){
    var rt=q.q||'',s1m=rt.match(/\(1\)([\s\S]*?)(?=\(2\)|$)/),s2m=rt.match(/\(2\)([\s\S]*?)$/);
    var stem=s1m?rt.substring(0,rt.indexOf('(1)')).trim():rt;
    var stmts=(s1m||s2m)?'<div class="ds-statements">'+(s1m?'<p><strong>(1)</strong> '+esc(s1m[1].trim())+'</p>':'')+(s2m?'<p><strong>(2)</strong> '+esc(s2m[1].trim())+'</p>':'')+'</div>':'';
    return'<div class="gmat-cr-pane"><div class="gmat-bookmark-row"><button class="gmat-bookmark-btn">Bookmark</button></div>'
      +'<div class="ds-label">DATA SUFFICIENCY</div>'
      +'<div class="gmat-q-indicator"><span class="gmat-check">Q'+(idx+1)+'.</span><div class="gmat-q-text">'+esc(stem)+'</div></div>'
      +stmts+'<div style="font-size:12px;color:#666;margin:10px 0 6px;font-style:italic">Choose the best answer:</div>'
      +'<div class="gmat-options">'+optBtns(q.o)+'</div></div>';
  }
  if(q.type==='RC'){
    var pp=Array.isArray(q.pass)?q.pass:(q.pass||'').split(/\n\n+/).filter(Boolean);
    return'<div class="gmat-passage">'+pp.map(function(p){return'<p>'+rCR(p,false)+'</p>';}).join('')+'</div>'
      +'<div class="gmat-qpane"><div class="gmat-bookmark-row"><button class="gmat-bookmark-btn">Bookmark</button></div>'
      +'<div class="gmat-q-indicator"><span class="gmat-check">Q'+(idx+1)+'.</span><div class="gmat-q-text">'+rCR(q.q,false)+'</div></div>'
      +'<div class="gmat-options">'+optBtns(q.o)+'</div></div>';
  }
  var isCR=q.type==='CR',parts=isCR?splitCR(q.q||''):[null,q.q||''],body=parts[0],stem=parts[1];
  if(isCR&&body){
    return'<div class="gmat-cr-pane"><div class="gmat-bookmark-row"><button class="gmat-bookmark-btn">Bookmark</button></div>'
      +'<div class="gmat-q-indicator"><span class="gmat-check">Q'+(idx+1)+'.</span><span style="font-size:11px;color:#888;text-transform:uppercase;margin-left:4px">Critical Reasoning</span></div>'
      +'<div class="gmat-cr-body">'+rCR(body,q.bold||false)+'</div>'
      +'<div class="gmat-cr-stem">'+rCR(stem,false)+'</div>'
      +'<div class="gmat-options">'+optBtns(q.o)+'</div></div>';
  }
  return'<div class="gmat-cr-pane"><div class="gmat-bookmark-row"><button class="gmat-bookmark-btn">Bookmark</button></div>'
    +(q.type==='PS'?'<div class="ds-label" style="background:#f0fff0;color:#2e6e2e;border-color:#b0d8b0">PROBLEM SOLVING</div>':'')
    +'<div class="gmat-q-indicator"><span class="gmat-check">Q'+(idx+1)+'.</span><div class="gmat-q-text">'+esc(stem)+'</div></div>'
    +'<div class="gmat-options">'+optBtns(q.o)+'</div></div>';
}

function renderProgressStrip(){
  var s=$('prog-strip'); if(!s) return;
  s.innerHTML=Q.map(function(q,i){
    var c='gmat-progress-dot'+(BK[i]?' bkm':A[i]?' ans':'')+(i===cur?' cur':'');
    return'<div class="'+c+'" title="Q'+(i+1)+'"></div>';
  }).join('');
}

// ── REVIEW TABLE ─────────────────────────────────────────
function showReviewTable(){
  $('rtbl-body').innerHTML=Q.map(function(q,i){
    var pr=(q.type==='CR'&&splitCR(q.q)[1])?splitCR(q.q)[1]:q.q;
    if(pr&&pr.length>72) pr=pr.substring(0,72)+'…';
    var tc={CR:'cr',RC:'rc',DS:'ds',PS:'ps'}[q.type]||'ps';
    return'<tr class="'+(BK[i]?'bkm-row':'')+'"><td><button class="rtbl-q-link" onclick="App.jumpToQ('+i+')">'+(i+1)+'</button></td>'
      +'<td>'+(BK[i]?'🔖':'')+'</td><td><span class="rtbl-type '+tc+'">'+q.type+'</span></td>'
      +'<td style="font-size:13px;color:#333">'+esc(pr||'')+'</td>'
      +'<td style="font-weight:bold;color:'+(A[i]?'#0066cc':'#999')+'">'+(A[i]||'—')+'</td></tr>';
  }).join('');
  $('rtbl-chg-disp').textContent=Math.max(0,MAX_CHANGES-ansChanges);
  vw('review-table');
}

// ── SUBMIT ────────────────────────────────────────────────
function finalSubmitSection(){
  clearInterval(tmr);
  commitPending(); // Only NOW mark questions as permanently used
  var score=0,total=Q.length;
  Q.forEach(function(q,i){if(q.a&&A[i]===q.a)score++;});
  var attempt={
    date:Date.now(), mode:MODE, score:score, total:total, timeLeft:timeLeft,
    questions:Q.map(function(q){return{type:q.type,topic:q.topic||'',q:q.q,o:q.o,a:q.a,e:q.e,pass:q.pass||null};}),
    answers:Object.assign({},A), bookmarks:Object.assign({},BK)
  };
  if(MODE==='mock-quant'){
    MOCK_STATE={quantAttempt:attempt}; Mc('msub'); Mc('mtime'); Mo('mmock-break-confirm'); return;
  }
  if(MODE==='mock-verbal'&&MOCK_STATE){
    var qa=MOCK_STATE.quantAttempt;
    var combined={
      date:Date.now(), mode:'mock', score:score+qa.score, total:total+qa.total, timeLeft:timeLeft,
      sections:[
        {label:'Quantitative',score:qa.score,total:qa.total,questions:qa.questions,answers:qa.answers,bookmarks:qa.bookmarks},
        {label:'Verbal',score:score,total:total,questions:attempt.questions,answers:attempt.answers,bookmarks:attempt.bookmarks}
      ]
    };
    var all=ld(); all.push(combined); sv(all); MOCK_STATE=null; showFinalReview(combined,'mock'); return;
  }
  var all=ld(); all.push(attempt); sv(all); showFinalReview(attempt,BACK_MODE);
}

// ── EXIT WITHOUT SAVING ───────────────────────────────────
function exitSession(){
  clearInterval(tmr);
  clearPending(); // Discard pending — questions return to pool
  MOCK_STATE=null; Q=[]; A={}; BK={};
  var m=MODE;
  toast('Session exited — questions returned to pool','s');
  if(m==='verbal'||m==='mock-verbal') showSubDash('verbal');
  else if(m==='quant'||m==='mock-quant') showSubDash('quant');
  else if(m==='ds') showSubDash('ds');
  else vw('menu-view');
}

// ── FINAL REVIEW ──────────────────────────────────────────
function showFinalReview(attempt,backMode){
  CRev=attempt; CRev._backMode=backMode||BACK_MODE;
  var isMock=attempt.mode==='mock';
  var questions,answers,bookmarks;
  if(isMock){
    questions=[]; answers={}; bookmarks={}; var offset=0;
    attempt.sections.forEach(function(sec){
      sec.questions.forEach(function(q,i){questions.push(q);answers[offset+i]=sec.answers[i];bookmarks[offset+i]=sec.bookmarks[i];});
      offset+=sec.questions.length;
    });
    CRev.questions=questions; CRev.answers=answers; CRev.bookmarks=bookmarks;
  } else {questions=attempt.questions;answers=attempt.answers;bookmarks=attempt.bookmarks;}
  $('rev-section-title').textContent=isMock?'Full Mock Score Report':(attempt.mode||'')+' Score Report';
  $('rev-score-inline').textContent=attempt.score+' / '+attempt.total+' correct ('+pct(attempt.score,attempt.total)+'%)';
  $('rev-qlist').innerHTML=questions.map(function(q,i){
    var ans=answers[i],dc=!ans?'u':(q.a&&ans===q.a)?'c':'w';
    return'<div class="rev-q-item'+(i===0?' on':'')+'" onclick="App.revQ('+i+')" id="rql'+i+'">'
      +'<span class="rev-q-num">'+(i+1)+'</span>'
      +'<span class="rev-dot '+dc+'"></span>'
      +'<span style="flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px">'+(bookmarks[i]?'🔖 ':'')+esc(q.type||'')+'</span></div>';
  }).join('');
  vw('rev'); App.revQ(0);
}

function showRevQ(idx){
  document.querySelectorAll('.rev-q-item').forEach(function(el,i){el.classList[i===idx?'add':'remove']('on');});
  var qs=CRev.questions,ans=CRev.answers,bkm=CRev.bookmarks;
  var q=qs[idx],my=ans[idx],L=['A','B','C','D','E'];
  var opts=(q.o||[]).map(function(o,i){
    var l=L[i],ic=(l===q.a),im=(l===my);
    var cl='rev-option'+(ic?' correct':im?' incorrect':'');
    var rc='rev-radio2'+(im&&ic?' filled-g':im?' filled-r':ic?' filled-g':'');
    return'<div class="'+cl+'"><div class="'+rc+'"></div><span><strong>'+l+'.</strong> '+esc(o)+(ic?'<span class="exp-tag">✓ Correct</span>':'')+'</span></div>';
  }).join('');
  var passHtml='';
  if(q.type==='RC'&&q.pass){
    var pp=Array.isArray(q.pass)?q.pass:q.pass.split(/\n\n+/).filter(Boolean);
    passHtml='<div style="background:#f5f5f5;border:1px solid #ddd;border-radius:4px;padding:14px 18px;margin-bottom:16px;font-family:Georgia,serif;font-size:13.5px;line-height:1.75;max-height:260px;overflow-y:auto;color:#333">'
      +pp.map(function(p){return'<p style="margin-bottom:.8em">'+rCR(p,false)+'</p>';}).join('')+'</div>';
  }
  var dsHtml='';
  if(q.type==='DS'){
    var rt=q.q||'',s1=rt.match(/\(1\)([\s\S]*?)(?=\(2\)|$)/),s2=rt.match(/\(2\)([\s\S]*?)$/);
    if(s1||s2) dsHtml='<div class="ds-statements" style="margin-bottom:12px">'+(s1?'<p><strong>(1)</strong> '+esc(s1[1].trim())+'</p>':'')+(s2?'<p><strong>(2)</strong> '+esc(s2[1].trim())+'</p>':'')+'</div>';
  }
  var hasExpl=q.e&&q.e.trim().length>10;
  var expl=hasExpl
    ?'<button class="exp-toggle-btn" onclick="var b=this.nextElementSibling;b.classList.toggle(\'on\');this.textContent=b.classList.contains(\'on\')?\'▲ Hide Explanation\':\'▼ Show Explanation\'">▼ Show Explanation</button><div class="exp-box">'+esc(q.e)+'</div>'
    :(q.a?'<div style="margin-top:12px;font-size:12px;color:#aaa">No explanation available.</div>':'');
  var qHtml='';
  if(q.type==='CR'){
    var p=splitCR(q.q||'');
    qHtml=(p[0]?'<div style="font-family:Georgia,serif;font-size:14px;line-height:1.75;margin-bottom:14px;color:#333">'+rCR(p[0],q.bold||false)+'</div>':'')
      +'<div style="font-size:14px;line-height:1.65;margin-bottom:14px">'+rCR(p[1],false)+'</div>';
  } else if(q.type==='DS'){
    var rr=q.q||'',se=rr.indexOf('(1)');
    qHtml='<div style="font-size:14px;line-height:1.65;margin-bottom:10px">'+esc(se>0?rr.substring(0,se).trim():rr)+'</div>';
  } else {
    qHtml='<div style="font-size:14px;line-height:1.65;margin-bottom:14px">'+esc(q.q||'')+'</div>';
  }
  $('rev-main').innerHTML='<div class="rev-qpanel">'
    +'<div style="font-size:12px;color:#888;margin-bottom:10px">Q'+(idx+1)+' of '+qs.length+(q.type?' · <strong>'+esc(q.type)+'</strong>':'')+(bkm[idx]?' · 🔖':'')+'</div>'
    +(q.topic?'<div style="font-size:11px;color:#888;font-family:\'Courier New\',monospace;margin-bottom:8px">'+esc(q.topic)+'</div>':'')
    +(!q.a?'<div style="background:#fff8e0;border:1px solid #e8d070;border-radius:3px;padding:7px 12px;font-size:12px;color:#7a6000;margin-bottom:10px">Answer key not available.</div>':'')
    +passHtml+qHtml+dsHtml
    +'<div class="divl"></div>'+opts+expl
    +'<div class="divl" style="margin-top:16px"></div>'
    +'<div style="display:flex;gap:8px;margin-top:4px">'
    +'<button class="gmat-btn gmat-btn-nav" style="font-size:12px" onclick="App.revQ('+(idx-1)+')" '+(idx===0?'disabled':'')+'>&#9664; Prev</button>'
    +'<button class="gmat-btn gmat-btn-nav" style="font-size:12px" onclick="App.revQ('+(idx+1)+')" '+(idx===qs.length-1?'disabled':'')+'>Next &#9654;</button>'
    +'<button class="gmat-btn gmat-btn-primary" style="font-size:12px;margin-left:auto" onclick="App.backFromReview()">&#9664; Back</button>'
    +'</div></div>';
}

// ── SUB-DASHBOARDS ────────────────────────────────────────
var ACTIVE_SUB='verbal';

function showSubDash(mode){
  ACTIVE_SUB=mode;
  var cfgs={
    verbal:{title:'Verbal',desc:'CR + RC · 8 Questions · 12 min (demo)',icon:'📖',tag:'verbal'},
    quant: {title:'Quant', desc:'PS + DS · 10 Questions · 15 min (demo)',icon:'🔢',tag:'quant'},
    ds:    {title:'Data Sufficiency',desc:'DS only · Flexible length',icon:'⚖️',tag:'ds'},
    mock:  {title:'Full Mock',desc:'Quant + Verbal · ~30 min (demo)',icon:'🎯',tag:'mock'}
  };
  var cfg=cfgs[mode]||{title:mode,desc:'',icon:'📝',tag:mode};
  // Filter attempts by mode
  var all=ld();
  var attempts=all.filter(function(a){
    if(mode==='mock') return a.mode==='mock';
    return a.mode===mode;
  });
  $('subdash-icon').textContent=cfg.icon;
  $('subdash-title').textContent=cfg.title+' Practice';
  $('subdash-desc').textContent=cfg.desc;
  // Stats
  var n=attempts.length;
  var bestAcc=n?Math.round(Math.max.apply(null,attempts.map(function(a){return a.score/a.total;}))*100)+'%':'—';
  var avgAcc=n?Math.round(attempts.reduce(function(s,a){return s+a.score/a.total;},0)/n*100)+'%':'—';
  var last=n?attempts[attempts.length-1]:null;
  $('subdash-s1').textContent=n;
  $('subdash-s2').textContent=bestAcc;
  $('subdash-s3').textContent=avgAcc;
  $('subdash-s4').textContent=last?pct(last.score,last.total)+'%':'—';
  $('subdash-s4b').textContent=last?fd(last.date):'';
  // Start button
  var startMap={
    verbal:"App.startVerbal()",
    quant: "App.openQuantSetup()",
    ds:    "App.openDSSetup()",
    mock:  "App.startMock()"
  };
  var startLabels={verbal:'New Verbal Sectional',quant:'New Quant Sectional',ds:'New DS Practice',mock:'New Full Mock'};
  $('subdash-start-btn').setAttribute('onclick',startMap[mode]||'');
  $('subdash-start-btn').textContent=(startLabels[mode]||'Start')+' →';
  // History table
  var rows=attempts.map(function(a){
    var gi=all.indexOf(a);
    var p=pct(a.score,a.total),cl=p>=70?'hi':p>=50?'mi':'lo';
    return'<tr>'
      +'<td>'+fd(a.date)+'</td>'
      +'<td><span class="sp '+cl+'">'+a.score+'/'+a.total+'</span></td>'
      +'<td><span class="sp '+cl+'">'+p+'%</span></td>'
      +'<td><div class="ab"><div class="abt"><div class="abf" style="width:'+p+'%"></div></div></div></td>'
      +'<td style="display:flex;gap:6px;padding:8px 18px">'
        +'<button class="dbtn dbtn-o sm" onclick="App.reviewAttempt('+gi+')">Review</button>'
        +'<button class="dbtn dbtn-d sm" onclick="App.confirmDel('+gi+')">&#128465;</button>'
      +'</td></tr>';
  }).reverse().join('');
  $('subdash-history').innerHTML=rows
    ?'<div class="htw"><table class="dash-table"><thead><tr><th>Date</th><th>Score</th><th>Accuracy</th><th>Progress</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    :'<div class="empty"><div style="font-size:1.8rem">'+cfg.icon+'</div><p style="color:var(--t3);font-size:.875rem;margin-top:12px">No '+cfg.title+' attempts yet. Start a session to track your progress.</p></div>';
  vw('subdash');
}

// ── GLOBAL DASHBOARD ─────────────────────────────────────
function showDash(){
  var all=ld();
  $('s1').textContent=all.length;
  if(all.length){
    var sc=all.map(function(a){return a.score/a.total;});
    $('s2').textContent=Math.round(Math.max.apply(null,sc)*100)+'%';
    $('s3').textContent=Math.round(sc.reduce(function(a,b){return a+b;})/sc.length*100)+'%';
    var last=all[all.length-1]; $('s4').textContent=pct(last.score,last.total)+'%'; $('s4b').textContent=fd(last.date);
  }
  var mL={verbal:'Verbal',quant:'Quant',ds:'DS',mock:'Full Mock'};
  var rows=all.slice().reverse().map(function(a,ri){
    var idx=all.length-1-ri,p=pct(a.score,a.total),cl=p>=70?'hi':p>=50?'mi':'lo';
    return'<tr>'
      +'<td>'+fd(a.date)+'</td>'
      +'<td><span class="sp '+cl+'">'+a.score+'/'+a.total+'</span></td>'
      +'<td><span class="sp '+cl+'">'+p+'%</span></td>'
      +'<td style="color:var(--t3);font-size:.8rem">'+(mL[a.mode]||a.mode||'—')+'</td>'
      +'<td><div class="ab"><div class="abt"><div class="abf" style="width:'+p+'%"></div></div></div></td>'
      +'<td style="display:flex;gap:6px;padding:8px 18px">'
        +'<button class="dbtn dbtn-o sm" onclick="App.reviewAttempt('+idx+')">Review</button>'
        +'<button class="dbtn dbtn-d sm" onclick="App.confirmDel('+idx+')">&#128465;</button>'
      +'</td></tr>';
  }).join('');
  $('hw').innerHTML=rows
    ?'<div class="htw"><table class="dash-table"><thead><tr><th>Date</th><th>Score</th><th>Accuracy</th><th>Mode</th><th>Progress</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
    :'<div class="empty"><div style="font-size:2rem">📊</div><p>No attempts yet.</p></div>';
}

// ── APP ───────────────────────────────────────────────────
var App={
  home: function(){ vw('menu-view'); },
  dash: function(){ showDash(); vw('dash'); },
  openSubDash: function(mode){ showSubDash(mode); },
  backFromReview: function(){
    if(CRev&&CRev._backMode) showSubDash(CRev._backMode);
    else vw('menu-view');
  },

  // Verbal
  startVerbal: function(){
    var qs=buildVerbalTest();
    launchSession(qs,'verbal','Verbal Reasoning',VERBAL_SECS,'verbal');
  },

  // Quant Setup
  openQuantSetup: function(){
    buildTopicGrid('quant-topics-grid');
    document.querySelectorAll('#quant-topics-grid input').forEach(function(b){
      b.checked=false; var c=b.closest('.topic-check'); if(c) c.classList.remove('selected');
    });
    $('quant-topic-all').checked=false;
    $('quant-sel-count').textContent='0 of 9 selected';
    $('quant-weighted-note').style.display='none';
    $('quant-start-btn').disabled=true;
    vw('quant-setup');
  },
  onTopicChange: function(gridId){
    var boxes=document.querySelectorAll('#'+gridId+' input[type=checkbox]');
    var sel=[];
    boxes.forEach(function(b){
      b.closest('.topic-check').classList.toggle('selected',b.checked);
      if(b.checked) sel.push(b.value);
    });
    $('quant-topic-all').checked=(sel.length===boxes.length);
    $('quant-sel-count').textContent=sel.length+' of '+boxes.length+' selected';
    $('quant-weighted-note').style.display=(sel.length===boxes.length?'block':'none');
    $('quant-start-btn').disabled=(sel.length===0);
  },
  toggleAllTopics: function(checked){
    document.querySelectorAll('#quant-topics-grid input[type=checkbox]').forEach(function(b){
      b.checked=checked; b.closest('.topic-check').classList.toggle('selected',checked);
    });
    App.onTopicChange('quant-topics-grid');
  },
  launchQuant: function(){
    var sel=getSelectedTopics('quant-topics-grid');
    if(!sel.length){toast('Select at least one topic','e');return;}
    var allLen=document.querySelectorAll('#quant-topics-grid input[type=checkbox]').length;
    var qs=buildQuantTest(sel,sel.length===allLen,QUANT_Q);
    if(!qs.length){toast('No questions available','e');return;}
    launchSession(qs,'quant','Quantitative Reasoning',QUANT_SECS,'quant');
  },

  // DS Setup
  openDSSetup: function(){
    $('ds-q-count').value=5;
    App.onDSCountChange();
    vw('ds-setup');
  },
  onDSCountChange: function(){
    var n=parseInt($('ds-q-count').value)||5;
    n=Math.max(1,Math.min(n,6));
    var secs=Math.round(n*2.25*60);
    $('ds-time-display').textContent=ft(secs)+' ('+n+' × 2:15 each)';
    $('ds-time-display2').textContent=n+' question'+(n===1?'':'s')+', '+ft(secs);
  },
  launchDS: function(){
    var n=Math.max(1,Math.min(parseInt($('ds-q-count').value)||5,6));
    var secs=Math.round(n*2.25*60);
    var qs=buildDSTest(n);
    if(!qs.length){toast('DS bank not loaded yet','e');return;}
    launchSession(qs,'ds','Data Sufficiency Practice',secs,'ds');
  },

  // Mock
  startMock: function(){
    var qs=buildQuantTest(QUANT_TOPICS.map(function(t){return t.id;}),true,QUANT_Q);
    launchSession(qs,'mock-quant','Quantitative Reasoning',QUANT_SECS,'mock');
  },
  takeBreak: function(){
    Mc('mmock-break-confirm');
    var secs=600; $('break-timer').textContent=ft(secs); vw('mock-break');
    breakTmr=setInterval(function(){secs--;$('break-timer').textContent=ft(secs);if(secs<=0){clearInterval(breakTmr);App.endBreak();}},1000);
  },
  endBreak: function(){
    Mc('mmock-break-confirm'); clearInterval(breakTmr);
    var vqs=buildVerbalTest(); launchSession(vqs,'mock-verbal','Verbal Reasoning',VERBAL_SECS,'mock');
  },

  // Test controls
  next: function(){
    if($('bn').dataset.locked==='1') return;
    var dest=cur<Q.length-1?cur+1:null;
    App.confirmNav(dest);
  },
  confirmNav: function(toIdx){
    $('mconf-ans').textContent=A[cur]||'—';
    $('mconf-qnum').textContent=cur+1;
    App._navDest=toIdx;
    Mo('mconf');
  },
  doNav: function(){
    Mc('mconf');
    var dest=App._navDest;
    if(dest===null){ App.confirmSub(); }
    else { showQ(dest); }
    App._navDest=null;
  },
  _navDest: null,
  pause: function(){ clearInterval(tmr); Mo('mpause'); },
  resume: function(){ Mc('mpause'); startTimer(); },
  confirmSub: function(){ $('mans').textContent=Object.keys(A).length; Mo('msub'); },
  goToReviewTable: function(){ Mc('msub'); Mc('mtime'); answersAtReview=Object.assign({},A); showReviewTable(); },
  goBackToTest: function(){ vw('test'); showQ(cur); },
  jumpToQ: function(idx){ answersAtReview=Object.assign({},A); vw('test'); startTimer(); showQ(idx); },
  finalSubmit: function(){ Mc('msub'); Mc('mtime'); finalSubmitSection(); },

  // Exit session
  confirmExit: function(){ Mc('mpause'); Mo('mexit'); },
  doExit: function(){ Mc('mexit'); exitSession(); },

  // Review
  revQ: function(idx){ showRevQ(idx); },
  reviewAttempt: function(idx){ var a=ld(); if(a[idx]){var m=a[idx].mode==='mock'?'mock':a[idx].mode; showFinalReview(a[idx],m);} },
  confirmDel: function(idx){ delIdx=idx; Mo('mdel'); },
  del: function(){
    var all=ld();
    var attempt=all[delIdx];
    // Free questions from this attempt back into the available pool
    if(attempt){
      // Collect all questions from the attempt (handle mock's nested sections too)
      var qs=[];
      if(attempt.sections){
        attempt.sections.forEach(function(sec){qs=qs.concat(sec.questions||[]);});
      } else {
        qs=attempt.questions||[];
      }
      qs.forEach(function(q){
        if(!q) return;
        var t=q.type;
        if(t==='DS'){ if(q.id) delete usedDS[q.id]; }
        else if(t==='CR'||t==='RC'){
          // Verbal questions are tracked by index into POOL arrays, not by id.
          // Rebuild: remove any CR/RC indices that are no longer referenced by remaining attempts.
          // We'll do a full rebuild after the splice below.
        } else {
          // Quant PS questions tracked by id
          if(q.id) delete usedQ[q.id];
        }
      });
      // Rebuild verbal used sets from remaining attempts after removal
      var remaining=all.filter(function(_,i){return i!==delIdx;});
      usedCR={}; usedRC={};
      remaining.forEach(function(a){
        var aqs=[];
        if(a.sections) a.sections.forEach(function(s){aqs=aqs.concat(s.questions||[]);});
        else aqs=a.questions||[];
        aqs.forEach(function(q){
          if(!q) return;
          if(q.type==='CR'){
            POOL.cr.forEach(function(c,i){if(c.q===q.q)usedCR[i]=1;});
          } else if(q.type==='RC'){
            POOL.rc.forEach(function(p,i){if(p.qs&&p.qs.some(function(rq){return rq.q===q.q;}))usedRC[i]=1;});
          }
        });
      });
      saveUsed();
    }
    all.splice(delIdx,1); sv(all); Mc('mdel'); toast('Deleted — questions returned to pool','s');
    var cv=document.querySelector('.view.active');
    if(cv&&cv.id==='subdash') showSubDash(ACTIVE_SUB);
    else showDash();
  },
};
