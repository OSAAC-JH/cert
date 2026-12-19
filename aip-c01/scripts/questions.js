// Keep the source numbering, IDs and choice labels, including zero-based note answers.
const isNote=!!info.lessons, bank=page==='bank', foundation=page==='foundation';
const store=legacy||state;
if(!isObject(store.answers))store.answers={};
if(bank&&!isObject(store.drafts))store.drafts={};
const levelCounts={basic:0,advanced:0};
const questions=cfg.raw.map(row=>{
 if(!isNote)return {id:String(row.num),num:row.num,topic:row.topic||'',correct:row.ko.answers,raw:row};
 const num=++levelCounts[row.level];
 const task='Task '+row.task;
 return {id:row.id||row.level+'-'+number(num), num, level:row.level, task,
  topic:row.topic||task, prompt:row.prompt||row.q, choices:row.options||row.o, correct:row.answer||row.a,
  why:row.why||row.e, link:row.link||'task-'+row.task.replace('.','-')};
});
const lookup=new Map(questions.map(q=>[q.id,q]));
const picked=(q,mode='study')=>{
 if(mode==='test'||mode==='report')return picks(state.real?.answers?.[q.id]);
 if(mode==='retry')return picks(state.retry[q.id]?.chosen);
 if(bank)return picks(store.answers[q.id]||store.drafts[q.id]);
 return picks(store.answers[q.id]?.chosen);
};
function graded(q,mode='study'){
 if(mode==='report')return true;
 if(mode==='test')return false;
 if(mode==='retry')return !!state.retry[q.id]?.graded;
 return bank?Array.isArray(store.answers[q.id]):!!store.answers[q.id]?.graded;
}
const right=(q,mode)=>matchesAnswer(picked(q,mode),q.correct);
const failed=q=>graded(q)&&!right(q);
const language=()=>bank&&store.language==='en'?'en':'ko';
const copyOf=q=>q.raw?.[language()];
const promptFor=q=>isNote?q.prompt:copyOf(q).question;
const optionLabel=j=>String.fromCharCode(65+j);
const answerText=values=>values.map(v=>isNote?optionLabel(v):v).join(', ');
const anchor=q=>isNote?'quiz-'+q.id:'q'+q.id;
const summary=(list,mode)=>{
 const done=list.filter(q=>mode==='test'||mode==='report'?complete(picked(q,mode),q.correct):graded(q,mode));
 const ok=done.filter(q=>right(q,mode)).length;
 return {count:done.length,ok,wrong:done.length-ok,left:list.length-done.length};
};
function record(q,mode,values,submit){
 if(mode==='test'){
  state.real.answers[q.id]=values;
  state.real.completed=questions.filter(item=>complete(picked(item,'test'),item.correct)).map(item=>item.id);
  state.real.last=q.id;
 }else if(mode==='retry'){
  state.retry[q.id]={chosen:values,graded:submit};
 }else{
  if(bank){
   if(submit){store.answers[q.id]=values;delete store.drafts[q.id]}
   else store.drafts[q.id]=values;
  }else store.answers[q.id]={chosen:values,graded:submit};
  if(legacy)persist(legacyKeys[page],store);
 }
 state.last=mode==='test'?'exam':mode==='retry'?'wrong':anchor(q);
 update();
}
function explain(q){
 if(isNote){
  const why=Array.isArray(q.why)?'<ul>'+q.why.map((t,j)=>'<li><b>'+optionLabel(j)+'</b>　'+esc(t)+'</li>').join('')+'</ul>':esc(q.why);
  return why+'<a class="review-link" href="#'+q.link+'">관련 개념 복습 '+icon('right')+'</a>';
 }
 const text=copyOf(q).explanation;
 const lines=typeof Intl.Segmenter==='function'?
  Array.from(new Intl.Segmenter(language(),{granularity:'sentence'}).segment(text),p=>p.segment.trim()).filter(Boolean):
  text.split(/(?<=[.!?])\s+/u);
 const ul=items=>'<ul>'+items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
 return ul(lines.slice(0,3))+(lines.length>3?'<details><summary>상세 해설 · '+(lines.length-3)+'개 항목 더 보기</summary>'+ul(lines.slice(3))+'</details>':'');
}
function reviewButton(id,label,kind='saved'){
 const b=document.createElement('button'),marked=kind==='saved';
 b.className='mark';b.innerHTML=icon('mark');b.dataset.record=id;
 function sync(){
  b.setAttribute('aria-pressed',!!state[kind][id]);
  b.title=(marked?'북마크':'검토 표시')+(state[kind][id]?' 해제':' 추가');
  b.setAttribute('aria-label',label+' '+b.title);
 }
 b.onclick=()=>{
  state[kind][id]=!state[kind][id];update();sync();
  document.dispatchEvent(new Event('markers'));
 };
 sync();return b;
}
function stabilize(el,fn){
 const before=el.getBoundingClientRect().top;
 fn();
 if(el.isConnected && el.offsetHeight)window.scrollBy({top:el.getBoundingClientRect().top-before,behavior:'instant'});
}
function showNumbers(list,mode,jump){
 const flags=mode==='test'||mode==='report'?state.real.flags:state.flags;
 dialog('문제 번호','<div class="pager">'+list.map((q,i)=>{
  const done=mode==='test'||mode==='report'?complete(picked(q,mode),q.correct):graded(q,mode);
  const label=flags[q.id]?'검토':!done?'미응답':mode==='test'?'응답':right(q,mode)?'정답':'오답';
  return '<a href="#'+anchor(q)+'" data-move="'+i+'" class="'+(flags[q.id]?'flag':done?mode==='test'?'picked':right(q,mode)?'ok':'bad':'')+'">'+number(q.num)+'<small>'+label+'</small></a>';
 }).join('')+'</div>');
 all('[data-move]',body).forEach(a=>a.onclick=e=>{e.preventDefault();modal.close();jump(list[Number(a.dataset.move)])});
}
function drawCard(q,mode,changed){
 const row=document.createElement('article'),test=mode==='test',report=mode==='report';
 const multi=q.correct.length>1, draft=()=>picked(q,mode), done=()=>graded(q,mode);
 row.id=(mode==='retry'?'retry-':'')+anchor(q);row.className='q-card';row.tabIndex=-1;
 const opts=isNote?q.choices.map((text,i)=>({text,label:i})):copyOf(q).choices;
 const intro=[q.topic,q.task!==q.topic?q.task:'',multi?q.correct.length+'개 선택':'단일 정답'].filter(Boolean).join(' · ');
 row.innerHTML='<div class="q-meta"><span class="q-num">Q'+number(q.num)+'</span><span>'+esc(intro)+'</span></div>'+
  '<h3 class="q-text" lang="'+language()+'">'+esc(promptFor(q))+'</h3><div class="q-options">'+
  opts.map((o,i)=>'<button class="q-option"><b>'+optionLabel(i)+'</b><span lang="'+language()+'">'+esc(o.text)+'</span></button>').join('')+
  '</div><div class="answer-tools"><span role="status"></span><button class="primary submit-one">답안 제출</button>'+
  '<button class="outline reveal" aria-expanded="false">해설 보기</button></div><div class="explain" hidden></div>';
 const get=s=>row.querySelector(s),buttons=all('.q-option',row),send=get('.submit-one'),reveal=get('.reveal'),feedback=get('.explain'),label=get('[role=status]');
 if(test){
  const flag=document.createElement('button');flag.className='outline flag';
  function refresh(){
   flag.setAttribute('aria-pressed',!!state.real.flags[q.id]);
   flag.innerHTML=icon('mark')+(state.real.flags[q.id]?'검토 표시됨':'검토 표시');
  }
  flag.onclick=()=>{state.real.flags[q.id]=!state.real.flags[q.id];refresh();update();changed(q)};
  refresh();get('.q-meta').append(flag);
 }else if(!report)get('.q-meta').append(reviewButton(q.id,'문제 '+q.num,isNote?'saved':'flags'));
 function detail(open){
  if(open && !feedback.childElementCount)feedback.innerHTML=(isNote||bank?'<b>정답 '+answerText(q.correct)+'</b> ':'')+explain(q);
  feedback.hidden=!open;feedback.classList.toggle('visible',open);
  reveal.setAttribute('aria-expanded',open);
  reveal.textContent=open?'해설 접기':'해설 보기';
 }
 row.detailsOpen=detail;
 reveal.onclick=()=>stabilize(row,()=>detail(feedback.hidden));
 function paint(){
  const a=draft(),finish=done();
  buttons.forEach((b,j)=>{
   const chosen=a.includes(opts[j].label), correct=finish&&q.correct.includes(opts[j].label);
   b.setAttribute('aria-pressed',chosen);b.disabled=finish;
   if(correct||finish&&chosen)b.setAttribute('aria-label',b.textContent+(correct?' · 정답':' · 오답')+(chosen?' · 내 선택':''));
   b.classList.toggle('correct',correct);b.classList.toggle('wrong',finish&&chosen&&!correct);
  });
  send.hidden=finish||test||(!multi&&!foundation);
  send.disabled=!complete(a,q.correct);
  reveal.hidden=test||(!finish&&!bank);
  if(finish){
   const blank=!complete(a,q.correct);
   label.textContent=(blank?'미응답':right(q,mode)?'정답':'오답')+' · 내 답 '+(answerText(a)||'—')+' · 정답 '+answerText(q.correct);
   label.className=!blank&&right(q,mode)?'positive':'negative';
  }else label.textContent=multi?'선택 '+a.length+' / '+q.correct.length:'';
  if(finish)detail(true);
 }
 function apply(values,submit){
  stabilize(row,()=>{
   record(q,mode,values,submit);paint();changed(q);
   if(submit)announce('문제 '+q.num+' '+label.textContent);
  });
 }
 buttons.forEach((b,i)=>b.onclick=()=>{
  if(done())return;
  const value=opts[i].label, chosen=draft();
  if(multi && !chosen.includes(value) && chosen.length>=q.correct.length){
   label.textContent='선택한 항목을 먼저 해제하세요.';return;
  }
  const values=multi?toggleChoice(chosen,value,q.correct.length):[value];
  apply(values,!test&&!multi&&!foundation);
 });
 send.onclick=()=>{if(!done()&&complete(draft(),q.correct))apply(draft(),true)};
 paint();return row;
}
function copyNumbers(text,button){
 const fallback=()=>{
  const field=document.createElement('textarea');field.value=text;field.style.cssText='position:fixed;left:0;top:0;opacity:0';
  document.body.append(field);let copied=false;
  try{field.focus({preventScroll:true});field.select();copied=document.execCommand('copy')}catch{}
  finally{field.remove();button.focus({preventScroll:true})}
  return copied;
 };
 (async()=>{
  try{await navigator.clipboard.writeText(text);return true}catch{return fallback()}
 })().then(ok=>{button.textContent=ok?'복사 완료':'직접 선택해 복사하세요';setTimeout(()=>button.textContent='복사하기',1800)});
}
function mountList(target,list,mode='study',after=()=>{}){
 const retry=mode==='retry',report=mode==='report';
 const topics=[...new Set(list.map(q=>q.topic).filter(Boolean))];
 if(page==='full')topics.unshift(...new Set(list.map(q=>q.task.split('.')[0].replace('Task','Domain'))));
 target.innerHTML='<div class="practice"><div class="totals"></div><div class="actions">'+
 '<button class="outline numbers">'+icon('grid')+'문제 번호</button><button class="outline summaryBtn">채점 요약</button>'+
 '<button class="quiet expand">해설 전체 펼치기</button>'+
 (!report?'<button class="quiet reset">'+icon('retry')+(retry?'복습 다시 풀기':'기록 초기화')+'</button>':'')+
 '</div></div><div class="filter-row">'+(topics.length?'<select aria-label="주제"><option value="">전체 주제</option>'+topics.map((t,i)=>'<option value="'+i+'">'+esc(t)+'</option>').join('')+'</select>':'')+
 '</div><div class="wrong-export" hidden><pre></pre><button class="outline">복사하기</button></div><div class="cards-list"></div><p class="empty" hidden>해당하는 문항이 없습니다.</p>';
 const get=s=>target.querySelector(s), filters=get('.filter-row'), topic=get('select'),box=get('.wrong-export');
 const strip=document.createElement('div');
 strip.className='strip';
 strip.innerHTML='<div hidden><span></span><progress aria-label="풀이 진도"></progress>'+
  '<button class="quiet">문제 번호</button><button class="quiet" aria-label="필터로 이동">'+icon('up')+' 필터</button></div>';
 get('.cards-list').before(strip);
 const [numbers,back]=all('button',strip);
 numbers.onclick=()=>get('.numbers').click();
 back.onclick=()=>filters.scrollIntoView({block:'start'});
 const entries=new Map(),combo=list.some(q=>q.correct.length>1);
 let filter='all',expand=false;
 const available=[['all','전체'],...(combo?[['single','단일 정답'],['multi','복수 정답']]:[]),['open','미응답'],['wrong','오답만 보기'],...(isNote?[['ok','정답']]:[]),[isNote?'saved':'flag',isNote?'북마크':'검토 표시']];
 const done=q=>report?complete(picked(q,mode),q.correct):graded(q,mode);
 const visible=q=>(!topic||topic.value===''||topics[Number(topic.value)]===q.topic||
   (page==='full'&&topics[Number(topic.value)]===q.task.split('.')[0].replace('Task','Domain')))&&
  ({all:true,single:q.correct.length===1,multi:q.correct.length>1,open:!done(q),wrong:done(q)&&!right(q,mode),
    ok:done(q)&&right(q,mode),saved:state.saved[q.id],flag:(report?state.real.flags:state.flags)[q.id]})[filter];
 function filterRows(){
  all('[data-filter]',filters).forEach(b=>b.setAttribute('aria-pressed',filter===b.dataset.filter));
  const shown=[];
  for(const [q,el] of entries){
   el.hidden=!visible(q);
   if(!el.hidden)shown.push(q);
  }
  get('.empty').hidden=!!shown.length;
  box.hidden=isNote||filter!=='wrong';
  if(!box.hidden){
   box.querySelector('pre').textContent=decodeURIComponent(location.pathname.split('/').pop())+'\n'+shown.map(q=>q.num).join(', ');
   box.querySelector('button').disabled=!shown.length;
  }
 }
 box.querySelector('button').onclick=e=>copyNumbers(box.querySelector('pre').textContent,e.currentTarget);
 for(const [value,label] of available){
  const b=document.createElement('button');b.textContent=label;b.dataset.filter=value;
  b.onclick=()=>{filter=value;filterRows()};filters.append(b);
 }
 if(topic)topic.onchange=filterRows;
 function stats(){
  const s=summary(list,mode);
  strip.querySelector('span').textContent=s.count+' / '+list.length;
  const meter=strip.querySelector('progress');
  meter.max=list.length;meter.value=s.count;
  get('.totals').innerHTML=bar(retry?'다시 푼 문항':'풀이 진도',s.count,list.length)+
    '<div class="progress-label"><span>정답 '+s.ok+'　오답 '+s.wrong+'　남음 '+s.left+'</span><span>정답률 '+(s.count?Math.round(100*s.ok/s.count)+'%':'—')+'</span></div>';
  if(bank){
   const parts=['단일','복수'].map((name,i)=>{
    const set=list.filter(q=>i?q.correct.length>1:q.correct.length===1),t=summary(set,mode);
    return name+' '+t.count+'/'+set.length+' · 정답 '+t.ok;
   });
   get('.totals').insertAdjacentHTML('beforeend','<p class="by-type">'+parts.join('　')+'</p>');
  }
 }
 function jump(q){
  filter='all';if(topic)topic.value='';filterRows();
  const row=entries.get(q);row.focus({preventScroll:true});row.scrollIntoView({block:'start'});
 }
 for(const q of list){
  const el=drawCard(q,mode,()=>{stats();filterRows();after()});
  get('.cards-list').append(el);entries.set(q,el);
 }
 get('.numbers').onclick=()=>showNumbers(list,mode,jump);
 get('.summaryBtn').onclick=()=>{
  const s=summary(list,mode);
  dialog('채점 요약','<h3>'+s.ok+' / '+list.length+'문항 정답</h3><p>제출 '+s.count+' · 오답 '+s.wrong+' · 미응답 '+s.left+'</p>'+
   (combo?['단일 정답','복수 정답'].map((name,i)=>{
    const group=list.filter(q=>i?q.correct.length>1:q.correct.length===1),part=summary(group,mode);
    return '<p>'+name+'　제출 '+part.count+' / '+group.length+' · 정답 '+part.ok+'</p>';
   }).join(''):'')+'<p class="footnote">문항별 동일 배점으로 집계한 학습용 결과입니다.</p>');
 };
 get('.expand').onclick=e=>{
  expand=!expand;
  for(const [q,el] of entries)if(!el.hidden&&(graded(q,mode)||bank))el.detailsOpen(expand);
  e.currentTarget.textContent=expand?'해설 전체 접기':'해설 전체 펼치기';
 };
 if(!report)get('.reset').onclick=()=>confirmAction(retry?'복습 답안 초기화':'학습 답안 초기화',
  retry?'첫 풀이 기록은 그대로 유지합니다.':'이 세트의 학습 답안과 오답 복습 기록을 지울까요? 실전 기록은 유지됩니다.','초기화',()=>{
   for(const q of list){
    delete state.retry[q.id];
    if(!retry){delete store.answers[q.id];if(bank)delete store.drafts[q.id]}
   }
   if(!retry&&legacy)persist(legacyKeys[page],store);
   update();mountList(target,list,mode,after);after();
  });
 target.applyFilter=filterRows;
 target.jump=jump;
 filterRows();stats();
}
document.addEventListener('markers',()=>all('.question-panel').forEach(p=>p.applyFilter?.()));
function sticky(){
 const offset=document.querySelector('header').offsetHeight;
 for(const strip of all('.strip')){
  const visible=strip.parentElement.querySelector('.filter-row').getBoundingClientRect().bottom<offset;
  strip.firstElementChild.hidden=!visible;
 }
}
window.addEventListener('scroll',sticky,{passive:true});
window.addEventListener('resize',sticky);
