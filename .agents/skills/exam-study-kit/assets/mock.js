const qs=cfg.questions,stage=$('stage'),statusBox=$('status');
const answer=q=>state.answers[q.id], answered=q=>complete(answer(q),q.answer);
const correct=q=>matchesAnswer(answer(q),q.answer);
const clean=t=>esc(t).replaceAll('\n','<br>');
const symbols='①②③④⑤⑥⑦⑧⑨⑩';
const picked=()=>qs.filter(answered).length;
const fresh=()=>({answers:{},flags:{},current:0});
if(!state.answers||!state.flags||!qs[state.current])state=fresh();
function remaining(){
 return state.deadline?Math.max(0,Math.ceil((state.deadline-Date.now())/1000)):Infinity;
}
function clockText(){
 const t=remaining();
 return !Number.isFinite(t)?'시간 제한 없음':'남은 시간 '+number(Math.floor(t/60))+':'+number(t%60);
}
function update(){
 if(!state.started||state.submitted){statusBox.innerHTML='';return}
 statusBox.innerHTML='<div class="progress-label"><span>응답 '+picked()+' / '+qs.length+'</span><span class="clock" id="clock">'+clockText()+'</span></div>'+
 '<progress aria-label="응답한 문항" value="'+picked()+'" max="'+qs.length+'"></progress>';
 const pager=$('exam-map');
 if(pager)pager.innerHTML=qs.map((q,i)=>{
  const flag=state.flags[q.id],label=flag?'검토':answered(q)?'응답':'미응답';
  return '<a href="#question" data-move="'+i+'" class="'+(flag?'flag':answered(q)?'picked':'')+'" '+(i===state.current?'aria-current="step"':'')+'>'+number(i+1)+'<small>'+label+'</small></a>';
 }).join('');
}
function tick(){
 if(!state.started||state.submitted)return;
 if(!remaining()){submit(true);return}
 if($('clock'))$('clock').textContent=clockText();
}
function submit(timedOut=false){
 if(state.submitted||!state.started)return;
 if(modal.open)modal.close();
 state.submitted=true;state.timedOut=timedOut;
 state.score=Number((qs.filter(correct).length*100/qs.length).toFixed(2));
 save();render(true);
}
function report(){
 const ok=qs.filter(correct).length,miss=picked()-ok,blank=qs.length-picked();
 const pass=cfg.passPercent==null?'':ok*100>=cfg.passPercent*qs.length?' · 기준 충족':' · 기준 미달';
 stage.innerHTML='<div class="practice"><div class="eyebrow">'+(state.timedOut?'시간 종료 · 자동 제출':'제출 완료')+'</div>'+
 '<h2 tabindex="-1" id="question">'+state.score+'점'+pass+'</h2><p>정답 '+ok+'개 · 오답 '+miss+'개 · 미응답 '+blank+'개</p></div>'+
 '<div class="actions">'+button('오답·미응답만 보기','outline','filter')+button('다시 응시','quiet','restart')+'</div><div id="report"></div>'+
 '<div class="resources" id="sources" hidden></div>';
 $('report').innerHTML=qs.map((q,i)=>{
  const result=correct(q)?'정답':answered(q)?'오답':'미응답';
  const options=q.choices.map((t,j)=>{
   const right=picks(q.answer).includes(j), chosen=picks(answer(q)).includes(j);
   const label=(right?'정답 ':'')+(chosen?'선택함 ':'');
   return '<div class="q-option '+(right?'correct':chosen?'wrong':'')+'"><span class="sr">'+label+'</span><span>'+symbols[j]+' '+clean(t)+'</span></div>';
  }).join('');
  return '<article class="q-card" data-correct="'+correct(q)+'"><div class="q-meta"><span class="q-num">Q'+number(i+1)+'</span><span class="sr">'+result+'</span>'+
    (!answered(q)?'<span class="tag">미응답</span>':'')+'</div><h3 class="q-text">'+clean(q.prompt)+'</h3><div class="q-options">'+options+
    '</div><div class="explain">'+clean(q.explanation)+'</div>'+(q.link?'<a class="review-link" href="'+q.link+'">관련 개념 복습하기 →</a>':'')+'</article>';
 }).join('');
 const filter=stage.querySelector('[data-action=filter]');filter.disabled=ok===qs.length;filter.setAttribute('aria-pressed','false');
 if(cfg.sources.length){
  $('sources').hidden=false;$('sources').innerHTML='<h2>출처</h2>'+cfg.sources.map(s=>'<p>'+clean(s)+'</p>').join('');
 }
}
function render(focus=false){
 if(state.submitted)report();
 else if(!state.started){
  stage.innerHTML='<div class="empty">'+icon('pencil')+'<h2>응시 안내</h2><p>제출 전까지 답을 바꾸고 검토할 문제를 표시할 수 있습니다.<br>미응답은 0점입니다. 제출하면 해설을 볼 수 있습니다.'+
   (cfg.minutes?'<br>시작 후 창을 닫아도 시간이 흐릅니다. 제한 시간이 지나면 자동 제출됩니다.':'')+'</p><div class="actions">'+button('모의고사 시작 '+icon('right'),'primary','begin')+'</div></div>';
 }else{
  const i=state.current,q=qs[i],multi=Array.isArray(q.answer);
  stage.innerHTML='<div class="q-card"><div class="switcher"><h2 class="q-num" id="question" tabindex="-1">Q'+number(i+1)+' / '+qs.length+'</h2>'+
   '<button class="outline" data-action="flag" aria-pressed="'+!!state.flags[q.id]+'">'+icon('mark')+(state.flags[q.id]?'검토 표시됨':'검토 표시')+'</button></div>'+
   '<fieldset class="answers"><legend class="q-text">'+clean(q.prompt)+(multi?' · '+q.answer.length+'개 선택':'')+'</legend><div class="q-options">'+q.choices.map((choice,j)=>
    '<label class="q-option"><input type="'+(multi?'checkbox':'radio')+'" name="choice" value="'+j+'" '+(picks(answer(q)).includes(j)?'checked':'')+'><span>'+symbols[j]+' '+clean(choice)+'</span></label>').join('')+'</div></fieldset>'+
    '<div class="switcher">'+button('이전','outline','prev')+button('다음','primary','next')+button('제출하기','outline','confirm')+'</div></div>'+
    '<details open><summary>문제 번호표</summary><div class="pager" id="exam-map"></div></details>';
  stage.querySelector('[data-action=prev]').disabled=i===0;
  stage.querySelector('[data-action=next]').disabled=i===qs.length-1;
 }
 update();
 if(focus&&$('question')){$('question').focus({preventScroll:true});window.scrollTo(0,0)}
}
stage.addEventListener('change',e=>{
 if(state.submitted||!state.started||e.target.name!=='choice')return;
 if(!remaining()){submit(true);return}
 const q=qs[state.current], i=Number(e.target.value);
 if(Array.isArray(q.answer)){
  state.answers[q.id]=toggleChoice(answer(q),i,q.answer.length);
  e.target.checked=answer(q).includes(i);
 }else state.answers[q.id]=i;
 state.answeredCount=picked();save();update();
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action],[data-move]');if(!b)return;
 const cmd=b.dataset.action;
 if(state.started&&!state.submitted&&!remaining()){submit(true);return}
 if(cmd==='cancel'){modal.close();return}
 if(cmd==='begin'&&!state.started){
  state.started=Date.now();state.deadline=cfg.minutes?state.started+cfg.minutes*60000:null;save();render(true);return;
 }
 if(state.submitted){
  if(cmd==='filter'){
   const only=b.getAttribute('aria-pressed')!=='true';
   b.setAttribute('aria-pressed',only);b.textContent=only?'전체 보기':'오답·미응답만 보기';
   all('[data-correct=true]').forEach(c=>c.hidden=only);
  }
  if(cmd==='restart')dialog('다시 응시','<p>이번 회차의 점수와 답안을 지우고 다시 응시할까요?</p><div class="actions">'+button('취소','outline','cancel')+button('기록 지우기','primary','clear')+'</div>');
  if(cmd==='clear'){modal.close();state=fresh();storage(key,null);render();window.scrollTo(0,0)}
  return;
 }
 if(!state.started)return;
 if(cmd==='flag'){
  const id=qs[state.current].id;state.flags[id]=!state.flags[id];b.setAttribute('aria-pressed',state.flags[id]);
  b.innerHTML=icon('mark')+(state.flags[id]?'검토 표시됨':'검토 표시');save();update();
 }
 if(cmd==='prev'||cmd==='next'||b.hasAttribute('data-move')){
  e.preventDefault();
  const n=cmd==='prev'?state.current-1:cmd==='next'?state.current+1:Number(b.dataset.move);
  if(qs[n]){state.current=n;save();render(true)}
 }
 if(cmd==='confirm')dialog('답안 제출','<p>미응답 '+(qs.length-picked())+'개 · 검토 표시 '+qs.filter(q=>state.flags[q.id]).length+'개</p><p>제출하면 답을 바꿀 수 없습니다.</p><div class="actions">'+button('계속 풀기','outline','cancel')+button('제출 확정','primary','submit')+'</div>');
 if(cmd==='submit')submit();
});
render();tick();setInterval(tick,1000);
document.addEventListener('visibilitychange',tick);
window.addEventListener('pageshow',tick);
