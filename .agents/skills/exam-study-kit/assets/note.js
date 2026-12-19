// Numbered panes follow the order declared in the source file.
const names=cfg.names.map(esc), panes=names.map((_,n)=>$('tab'+n));
const lessons=cfg.lessons,sets=cfg.sets,wrongTab=names.length-2,savedTab=names.length-1;
for(const k of ['answers','saved','done','retry','pos','drafts']){
 if(!state[k]||typeof state[k]!=='object'||Array.isArray(state[k]))state[k]={};
}
const questions=[],items=new Map(),bySet={},concepts=all('article.card');
const panelOf=el=>Number(el.closest('.pane').id.slice(3));
let current=0,anchor='',timer,reviewing=false;
function mark(el,title){
 const b=document.createElement('button');
 b.type='button';b.className='mark';b.dataset.mark=el.id;b.innerHTML=icon('mark');
 b.setAttribute('aria-label',title+' 북마크');
 b.setAttribute('aria-pressed',!!state.saved[el.id]);b.title=state.saved[el.id]?'북마크 해제':'북마크 추가';
 return b;
}
concepts.forEach((card,i)=>{
 const h=card.querySelector('h3'),title=h.querySelector('.ct').textContent;
 items.set(card.id,{el:card,title,desc:'개념 '+number(i+1)+' · '+cfg.names[panelOf(card)]});
 h.append(mark(card,title));
});
lessons.forEach(n=>{
 const el=panes[n];el.insertAdjacentHTML('beforeend','<div class="end">'+button('학습 완료','outline','finish')+
 (n<lessons.length?'<a class="primary" href="#tab'+(n+1)+'">다음 절'+icon('right')+'</a>':sets.length?'<a class="primary" href="#tab'+sets[0]+'">문제 풀기'+icon('right')+'</a>':'<a class="primary" href="#tab0">장 요약'+icon('right')+'</a>')+'</div>');
});
const tables=all('.table-wrap');
tables.forEach((wrap,i)=>{
 const t=wrap.querySelector('table'), cols=t.rows[0].cells.length;
 const name=Array.from(t.rows[0].cells).map(el=>el.textContent.trim()).join(', ');
 wrap.setAttribute('aria-label','표 '+(i+1)+' · '+name);
 t.style.minWidth=cols===2?'0':(cols*9.6)+'em';
 const hint=document.createElement('p');hint.className='hint';hint.hidden=true;
 hint.innerHTML=icon('swap')+'표를 좌우로 밀어 보세요';wrap.before(hint);
});
function measure(){
 for(const wrap of tables){
  if(!wrap.offsetWidth)continue;
  const wide=wrap.scrollWidth>wrap.clientWidth+1;
  wrap.classList.toggle('wide',wide);wrap.previousElementSibling.hidden=!wide;
  if(wide){wrap.tabIndex=0;wrap.setAttribute('role','region')}
  else{wrap.removeAttribute('tabindex');wrap.removeAttribute('role')}
 }
 root.style.setProperty('--offset',document.querySelector('header').offsetHeight+'px');
}
window.addEventListener('resize',measure);
const answered=q=>complete(state.answers[q.id],q.answer)&&picks(state.answers[q.id]).every(i=>!!q.opts[i]);
const correct=q=>matchesAnswer(state.answers[q.id],q.answer);
const wrong=()=>questions.filter(q=>answered(q)&&!correct(q));
const pending=()=>wrong().filter(q=>!matchesAnswer(state.retry[q.id],q.answer));
const marks=()=>Object.keys(state.saved).filter(id=>items.has(id)&&state.saved[id]);
const score=n=>{
 const group=bySet[n],count=group.filter(answered).length,ok=group.filter(correct).length;
 return {count,ok,miss:count-ok,total:group.length,remaining:group.length-count}
};
const progress=(label,n,total)=>'<div class="progress-label"><strong>'+label+'</strong><span><b>'+n+'</b> / '+total+'</span></div><progress value="'+n+'" max="'+total+'" aria-label="'+label+'"></progress>';
function paint(q,el=q.el,choice=state.answers[q.id]){
 const opts=all('.q-option',el),done=complete(choice,q.answer);
 const check=el.querySelector('.multi-check');
 const selection=el===q.el&&!done?state.drafts[q.id]:choice;
 if(check){check.hidden=done;check.disabled=done||!complete(selection,q.answer)}
 opts.forEach((b,i)=>{
  const right=picks(q.answer).includes(i),chosen=picks(selection).includes(i);
  b.disabled=done;b.classList.toggle('correct',done&&right);b.classList.toggle('wrong',done&&!right&&chosen);
  if(check)b.setAttribute('aria-pressed',chosen);
  if(done&&(chosen||right)){
   b.setAttribute('aria-label',b.textContent+(chosen?' · 선택함':'')+(right?' · 정답':' · 오답'));
  }else b.removeAttribute('aria-label');
 });
 el.querySelector('.explain').classList.toggle('visible',done);
 const links=el.querySelector('.detail-links');if(links)links.hidden=!done;
}
function announceChoice(q,el,choice,event){
 if(event.detail===0)el.querySelector('.explain').focus();
 announce(q.desc+' · '+(matchesAnswer(choice,q.answer)?'정답':'오답, 정답은 '+picks(q.answer).map(i=>'①②③④⑤⑥⑦⑧⑨⑩'[i]).join(', ')));
}
function bindChoices(q,el,submit){
 const options=all('.q-option',el), multi=Array.isArray(q.answer);
 let draft=el===q.el?picks(state.drafts[q.id]):[];
 const check=el.querySelector('.multi-check');
 if(check)check.onclick=e=>submit([...draft],e);
 options.forEach((b,i)=>{
  if(picks(q.answer).includes(i))b.setAttribute('data-answer-key','');
  b.onclick=e=>{
   if(b.disabled)return;
   if(!multi)return submit(i,e);
   draft=toggleChoice(draft,i,q.answer.length);
   if(el===q.el){
    if(draft.length)state.drafts[q.id]=draft;else delete state.drafts[q.id];
    state.practice=q.n;state.last=q.n;save();updateScore(q.n);
   }
   options.forEach((o,j)=>o.setAttribute('aria-pressed',draft.includes(j)));
   check.disabled=!complete(draft,q.answer);
  };
 });
}
sets.forEach(n=>{
 const pane=panes[n];
 const group=bySet[n]=all('.q-card',pane).map((el,i)=>{

  const meta=el.querySelector('.q-meta'),num='Q'+number(i+1),title=el.querySelector('.q-text').textContent.trim();
  const q={el,n,id:el.id,num,title,desc:cfg.names[n]+' · '+num,opts:all('.q-option',el),answer:JSON.parse(el.dataset.answer)};
  if(Array.isArray(q.answer))el.querySelector('.q-options').insertAdjacentHTML('afterend','<button class="primary multi-check" disabled>'+q.answer.length+'개 선택 후 채점</button>');
  items.set(q.id,q);questions.push(q);meta.append(mark(el,q.desc));
  if(!answered(q))delete state.answers[q.id];
  el.querySelector('.explain').tabIndex=-1;
  const ref=el.dataset.concept;
  if(ref&&items.has(ref)){
   const links=document.createElement('div');links.className='detail-links';
   const a=document.createElement('a');a.href='#'+ref;a.textContent=items.get(ref).title+' 복습하기 →';links.append(a);
   el.querySelector('.explain').after(links);
  }
  q.submit=(j,e)=>{
    if(answered(q))return;
    delete state.drafts[q.id];
    state.answers[q.id]=j;paint(q);updateScore(n);updateNav();state.practice=n;state.last=n;remember();save();
    announceChoice(q,el,j,e);
  };
  bindChoices(q,el,q.submit);
  paint(q);return q
 });
 const heading=pane.querySelector('.practice');
 heading.innerHTML='<div class="eyebrow">'+esc(cfg.title)+' <span>/</span> 문제 풀이</div><h2>'+names[n]+'</h2><p>보기를 선택하면 바로 채점하고 해설을 보여 드립니다.</p><div class="totals"></div>';
 heading.insertAdjacentHTML('afterend','<div class="actions">'+button(icon('grid')+'문제 번호','outline','numbers')+button('미풀이 이동','outline','nextOpen')+button(icon('retry')+'다시 풀기','quiet','reset')+'</div>');
 pane.insertAdjacentHTML('beforeend','<div class="end">'+button('채점 요약','outline','score')+'<a class="primary" href="#tab'+(n+1)+'">'+(n===sets.at(-1)?'오답 복습하기':names[n+1]+' 풀기')+icon('right')+'</a></div>');
 if(group.some(q=>Array.isArray(q.answer)))heading.querySelector('p').textContent='단일 정답은 선택 즉시, 복수 정답은 필요한 개수를 선택하고 채점 버튼을 누르면 해설이 열립니다.';
 updateScore(n);
});
function updateScore(n){
 const {count,ok,miss,total,remaining}=score(n),pane=panes[n];
 pane.querySelector('.totals').innerHTML=progress('풀이 진도',count,total)+'<div class="progress-label"><span>정답 '+ok+'　오답 '+miss+'　남음 '+remaining+'</span><span>정답률 '+(count?Math.round(ok/count*100)+'%':'—')+'</span></div>';
 pane.querySelector('[data-action=nextOpen]').hidden=!remaining;
 pane.querySelector('[data-action=reset]').disabled=!count&&!bySet[n].some(q=>state.drafts[q.id]);
}
function sideMenu(){
 const done=lessons.filter(n=>state.done[n]).length;
 const navItem=(n,pre,post='')=>'<a href="#tab'+n+'" class="menu-item"'+(current===n?' aria-current="page"':'')+'>'+pre+names[n]+post+'</a>';
 return '<div class="progress-box">'+progress('학습 진도',done,lessons.length)+'</div>'+navItem(0,icon('grid'))+
 '<div class="side-heading">개념 학습<button data-action="search" aria-label="개념 찾기">'+icon('search')+'</button></div>'+
 lessons.map(n=>navItem(n,'<span class="ordinal">'+number(n)+'</span>',state.done[n]?'<span class="finished" aria-label="완료">✓</span>':'')).join('')+
  (sets.length?'<div class="side-heading">문제 풀이<span>'+questions.filter(answered).length+' / '+questions.length+'</span></div>':'')+
 sets.map(n=>navItem(n,icon('pencil'),'<small>'+score(n).count+' / '+bySet[n].length+'</small>')).join('');
}
function updateNav(){
 $('side').innerHTML=sideMenu();
 const active=current===savedTab?3:current===wrongTab?2:sets.includes(current)?1:0;
 all('.modes a').forEach(a=>{const i=Number(a.id.slice(3));
  if(i===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  if(i>=2){const count=i===2?pending().length:marks().length;a.lastElementChild.textContent=count;a.lastElementChild.hidden=!count}
 });
 if($('nav1'))$('nav1').href='#tab'+(sets.includes(state.practice)?state.practice:sets[0]);
 const done=lessons.filter(n=>state.done[n]).length;
 $('mobileProgress').innerHTML='<div class="progress-box">'+progress('학습 진도',done,lessons.length)+'</div>';
 $('compact').innerHTML=current>0&&current<wrongTab?button(icon('list')+(lessons.includes(current)?'제'+current+'절 · '+names[current]:names[current])+'<span>목차 보기</span>','quick','menu'):'';
 if(lessons.includes(current)){
  const b=panes[current].querySelector('[data-action=finish]');
  b.setAttribute('aria-pressed',!!state.done[current]);b.innerHTML=icon('check')+(state.done[current]?'학습 완료됨':'학습 완료');
 }
 let last=state.last;
 if(!panes[last]||last>=wrongTab||last<1)last=0;
 const next=lessons.find(n=>!state.done[n])||sets[0]||1;
 const target=last&&lessons.includes(last)&&state.done[last]?next:last||next;
 $('start').href='#tab'+target;
 $('start').innerHTML=(last||done?names[target]+' 이어보기':'학습 시작하기')+icon('right');
}

function entry(it,removable=false){
 return '<div class="entry"><a href="#'+it.el.id+'"><small>'+esc(it.desc)+'</small><strong>'+esc(it.title)+'</strong></a>'+
 (removable?mark(it.el,it.desc).outerHTML:icon('chev'))+'</div>';
}
function empty(label,n,text,go){
 return '<div class="empty">'+icon(sets.includes(n)?'retry':'mark')+'<h3>'+label+'</h3><p>'+text+'</p><a class="primary" href="#tab'+n+'">'+go+icon('right')+'</a></div>'
}
function collection(n){
 const box=panes[n],top='<div class="collection"><div class="eyebrow">'+esc(cfg.title)+'</div><h2>'+names[n]+'</h2>';
 if(n===savedTab){
  const ids=marks();
  box.innerHTML=top+'<p>저장한 개념과 문제 '+ids.length+'개</p></div>'+(ids.length?ids.reverse().map(id=>entry(items.get(id),true)).join(''):empty('아직 저장한 항목이 없습니다',1,'개념이나 문제 오른쪽의 북마크를 눌러 저장하세요.','개념 보러 가기'));
  return;
 }
 const errors=wrong(),open=pending(),completed=errors.filter(q=>!open.includes(q));
 box.innerHTML=top+'<p>처음 틀린 문제 '+errors.length+'개 · 복습 완료 '+completed.length+'개 · 남은 문제 '+open.length+'개</p></div>';
 if(!errors.length){box.insertAdjacentHTML('beforeend',empty('복습할 오답이 없습니다',sets[0]||1,'문제를 풀고 나면 틀린 문항이 이곳에 모입니다.','문제 풀기'));return}
 if(reviewing){
  box.insertAdjacentHTML('beforeend','<div class="actions">'+button('목록으로','outline','backReview')+'<span class="small">첫 풀이 점수는 유지됩니다.</span></div>');
  for(const q of open){
   const copy=q.el.cloneNode(true);copy.removeAttribute('id');
   copy.querySelector('.q-meta').insertAdjacentHTML('afterbegin','<span class="tag">'+names[q.n]+'</span>');paint(q,copy,null);
   bindChoices(q,copy,(i,e)=>{
    state.retry[q.id]=i;paint(q,copy,i);save();updateNav();
    announceChoice(q,copy,i,e);
    box.querySelector('.collection p').textContent='처음 틀린 문제 '+errors.length+'개 · 복습 완료 '+(errors.length-pending().length)+'개 · 남은 문제 '+pending().length+'개';
    $('reviewEnd').textContent=pending().length?'남은 오답 다시 풀기':'복습 결과 보기';
   });
   box.append(copy);
  }
  box.insertAdjacentHTML('beforeend','<div class="end"><button id="reviewEnd" class="primary" data-action="retry">남은 오답 다시 풀기</button></div>');return
 }
 if(open.length)box.insertAdjacentHTML('beforeend','<div class="actions">'+button(icon('retry')+'오답 '+open.length+'개 다시 풀기','primary','retry')+'</div>'+open.map(q=>entry(q)).join(''));
 if(completed.length)box.insertAdjacentHTML('beforeend','<h3 class="revised">복습 완료</h3>'+completed.map(q=>entry(q)).join(''));
}
function search(){
 dialog('개념 찾기','<input type="search" id="find" aria-label="개념과 본문 검색" placeholder="검색어를 입력하세요"><div id="matches"></div>');
 const input=$('find');input.focus();
 const run=()=>{const clean=t=>t.toLowerCase().replace(/\s+/g,'');
 const found=concepts.filter(c=>clean(c.textContent).includes(clean(input.value)));
 $('matches').innerHTML='<p class="small" role="status">개념 '+found.length+'개</p>'+found.map(c=>entry(items.get(c.id))).join('')};
 input.oninput=run;run();
}
$('menu').onclick=()=>dialog(cfg.title+' 목차',sideMenu(),true);
$('search').onclick=search;
function numbers(){
 const n=current;
 dialog(cfg.names[n]+' · 문제 번호','<p class="small">번호를 누르면 해당 문항으로 이동합니다.</p><div class="pager">'+bySet[n].map((q,i)=>{
 const tag=answered(q)?(correct(q)?'정답':'오답'):'미풀이';
 return '<a href="#'+q.id+'" class="'+(!answered(q)?'':correct(q)?'ok':'bad')+'">'+number(i+1)+'<small>'+tag+'</small></a>';
 }).join('')+'</div>');
}
function act(cmd){
 const n=current;
 if(cmd==='menu')$('menu').click();
 if(cmd==='search')search();
 if(cmd==='finish'){
  state.done[n]=!state.done[n];save();updateNav();announce(state.done[n]?'학습 완료로 표시했습니다.':'학습 완료 표시를 해제했습니다.');
 }
 if(cmd==='numbers')numbers();
 if(cmd==='nextOpen'){const q=bySet[n].find(q=>!answered(q));if(q)go(q.id)}
 if(cmd==='reset'){
  dialog('다시 풀기','<p>'+names[n]+'의 풀이 기록과 오답 복습 기록을 초기화할까요? 북마크와 다른 문제 세트는 유지됩니다.</p><div class="actions">'+button('취소','outline','cancel')+button('초기화','primary','clear')+'</div>');
 }
 if(cmd==='cancel')modal.close();
 if(cmd==='clear'){
  bySet[n].forEach(q=>{
   delete state.answers[q.id];delete state.retry[q.id];delete state.drafts[q.id];paint(q);
   bindChoices(q,q.el,q.submit);
  });
  modal.close();updateScore(n);state.pos[n]=0;save();go('tab'+n,true);announce('이 세트의 풀이 기록을 초기화했습니다.');
 }
 if(cmd==='score'){
  const {ok,miss,total,remaining}=score(n);
  dialog(cfg.names[n]+' 채점 요약',progress('정답 수',ok,total)+'<p class="revised">전체 기준 '+Math.round(ok/total*100)+'점 · 오답 '+miss+'개 · 미풀이 '+remaining+'개</p><div class="actions">'+button('닫기','outline','cancel')+'<a class="primary" href="#tab'+wrongTab+'">오답 노트</a></div>');
 }
 if(cmd==='retry'||cmd==='backReview'){
  reviewing=cmd==='retry'&&pending().length>0;collection(wrongTab);window.scrollTo(0,0);$('content').focus({preventScroll:true});
 }
}
function remember(){
 if(current>0&&current<wrongTab){state.pos[current]=Math.max(0,Math.round(window.scrollY));save()}
}
function resolve(id){
 return items.has(id)?panelOf(items.get(id).el):panes.some(p=>p.id===id)?Number(id.slice(3)):null;
}
if('scrollRestoration' in history)history.scrollRestoration='manual';
function show(id,restore=false,initial=false){
 const n=resolve(id)??0;
 clearTimeout(timer);current=n;anchor=id;reviewing=false;
 if(n>0&&n<wrongTab)state.last=n;
 if(sets.includes(n))state.practice=n;
 state.view=n;
 if(n>=wrongTab)collection(n);
 panes.forEach((el,i)=>el.hidden=n!==i);
 updateNav();measure();
 document.title=cfg.title+' · '+cfg.names[n]+' | '+cfg.course;
 const target=items.get(id)?.el;
 const destination=target||$('content');
 if(!initial){destination.tabIndex=-1;destination.focus({preventScroll:true})}
 if(restore&&Number.isFinite(state.pos[n]))window.scrollTo(0,state.pos[n]);
 else if(target)target.scrollIntoView({block:'start'});
 else window.scrollTo(0,0);
 save();
}
function go(id,top=false){
 if(resolve(id)===null)return;
 if(modal.open)modal.close();
 if(!top)remember();
 const resume=!top&&current===0&&id===$('start').hash.slice(1)&&resolve(id)===state.last;
 if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
 show(id,resume);remember();
}
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]');
 if(link&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
  const id=link.hash.slice(1);
  e.preventDefault();
  if(id==='top'||id==='content'){window.scrollTo(0,0);$('content').focus({preventScroll:true});return}
  go(id);return;
 }
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.action)act(b.dataset.action);
 if(b.dataset.mark){
  const id=b.dataset.mark;
  if(state.saved[id])delete state.saved[id];else state.saved[id]=true;
  all('[data-mark="'+id+'"]').forEach(other=>{other.setAttribute('aria-pressed',!!state.saved[id]);other.title=state.saved[id]?'북마크 해제':'북마크 추가'});
  announce(state.saved[id]?'북마크에 저장했습니다.':'북마크에서 삭제했습니다.');
  if(current===savedTab){collection(savedTab);$('content').focus({preventScroll:true})}
  updateNav();save();
 }
});
function historyView(){
 const id=location.hash.slice(1)||'tab0';
 if(id!==anchor){remember();show(id,!items.has(id))}
}
window.addEventListener('popstate',historyView);
window.addEventListener('hashchange',historyView);
window.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(remember,160)},{passive:true});
window.addEventListener('pagehide',remember);
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
const initialId=location.hash.slice(1);
const first=initialId||'tab'+(Number.isInteger(state.view)&&panes[state.view]?state.view:0);
const reload=performance.getEntriesByType('navigation')[0]?.type==='reload';
show(first,!initialId||reload,true);
