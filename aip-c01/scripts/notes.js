const units=cfg.units, labels=cfg.labels, lessons=units.slice(0,info.lessons);
const groups=new Map(), sections=new Map();
let current='';
function completed(id){
 return foundation?(Array.isArray(store.completed)&&store.completed.includes(id)):!!state.done[id];
}
function markDone(id){
 const next=!completed(id);
 if(foundation){
  const set=new Set(Array.isArray(store.completed)?store.completed:[]);
  if(next)set.add(id);else set.delete(id);
  store.completed=[...set];persist(legacyKeys.foundation,store);
 }else state.done[id]=next;
 state.last=id;update();refreshNotes();
}
function totals(){
 return bar('학습 진도',lessons.filter(completed).length,lessons.length);
}
function navigation(){
 const item=(id,name,pre,extra='')=>'<a class="menu-item" href="#'+id+'" '+(current===id?'aria-current="page"':'')+'>'+pre+esc(name)+extra+'</a>';
 return '<div class="progress-box">'+totals()+'</div><div class="side-heading">개념 학습</div>'+
  units.map((id,i)=>{
   const set=groups.get(id);
   return (set&&i===units.length-2?'<div class="side-heading">문제 풀이</div>':'')+
    item(id,labels[i],set?icon('pencil'):'<span class="ordinal">'+number(i+1)+'</span>',
    set?'<small>'+summary(set,'study').count+' / '+set.length+'</small>':
     completed(id)?'<span class="finished" aria-label="학습 완료">✓</span>':'');
  }).join('')+'<div class="side-heading">복습</div>'+
  (questions.length?item('wrong','오답 노트',icon('retry'),'<small>'+questions.filter(failed).length+'</small>'):'')+
  item('saved','북마크',icon('mark'),'<small>'+Object.values(state.saved).filter(Boolean).length+'</small>')+
  '<button class="menu-item" id="printNote">'+icon('papers')+'인쇄 / PDF</button>';
}
function refreshNotes(){
 $('side').innerHTML=navigation();
 $('mobileProgress').innerHTML=totals();
 all('[data-complete]').forEach(b=>{
  const done=completed(b.dataset.complete);
  b.setAttribute('aria-pressed',done);b.textContent=done?'✓ 학습 완료':'학습 완료 표시';
 });
 const n=lessons.filter(completed).length;
 all('.read-count').forEach(b=>b.textContent=n+' / '+lessons.length+'장 완료');
 all('[id^="read-bar-"]').forEach(b=>b.style.width=n*100/lessons.length+'%');
 all('[data-record]').forEach(b=>b.setAttribute('aria-pressed',!!state.saved[b.dataset.record]));
}
function entry(id,title,desc){
 const box=document.createElement('div');box.className='entry';
 const a=document.createElement('a');a.href='#'+id;
 a.innerHTML='<small>'+esc(desc)+'</small><strong>'+esc(title)+'</strong>';
 box.append(a);return box;
}
function collection(name){
 const box=$('collection');box.replaceChildren();box.hidden=false;
 const heading=document.createElement('h2');box.append(heading);
 if(name==='wrong'){
  const errors=questions.filter(failed);
  const pending=errors.filter(q=>!graded(q,'retry')||!right(q,'retry'));
  heading.textContent='오답 노트 · '+errors.length+'문항';
  box.insertAdjacentHTML('beforeend','<p>복습 완료 '+(errors.length-pending.length)+' · 첫 풀이 점수는 유지됩니다.</p>');
  if(!errors.length){box.insertAdjacentHTML('beforeend','<p class="empty">틀린 문제가 이곳에 모입니다.</p>');return}
  const btn=document.createElement('button');btn.className='primary';btn.textContent='오답 다시 풀기';box.append(btn);
  const list=document.createElement('div');list.className='question-panel';box.append(list);
  errors.forEach(q=>list.append(entry(anchor(q),q.prompt,labels[units.indexOf(q.unit)]+' · '+number(q.num)+(pending.includes(q)?'':' · 복습 완료'))));
  btn.onclick=()=>{
   const group=pending.length?pending:errors;
   for(const q of group)delete state.retry[q.id];
   update();btn.textContent='복습 결과 보기';btn.onclick=()=>collection(name);
   mountList(list,group,'retry',refreshNotes);
  };
 }else{
  heading.textContent='북마크';
  for(const [id,it] of sections){
   if(!state.saved[id])continue;
   const el=entry(it.target,it.title,it.desc);
   el.append(reviewButton(id,it.title));box.append(el);
  }
  if(box.children.length===1)box.insertAdjacentHTML('beforeend','<p class="empty">개념과 문제 옆의 북마크 아이콘을 눌러 저장하세요.</p>');
 }
}
function show(target,scroll=true){
 if(modal.open)modal.close();
 const requested=$(target)||$('panel-'+target);
 const id=['wrong','saved'].includes(target)?target:requested?.closest('.unit')?.id||units[0];
 current=id;
 all('.unit').forEach(unit=>unit.hidden=unit.id!==id);
 $('collection').hidden=true;
 if(['wrong','saved'].includes(id))collection(id);
 navActive('#'+(groups.has(id)?units.at(-2):units.includes(id)?units[0]:id));
 refreshNotes();
 if(requested?.matches('.q-card')&&groups.has(id)){
  const q=lookup.get(target.slice(5));if(q)$(id).querySelector('.question-panel').jump(q);
 }else if(requested && requested.id!==id && requested.closest('.unit')){
  const closed=requested.closest('details');if(closed)closed.open=true;
  requested.scrollIntoView({block:'start'});
 }else if(scroll)goTop();
 if(!damage.has(key)){state.last=requested?.closest('.unit')?requested.id:id;update()}
}
function openTarget(dest){
 if(location.hash==='#'+dest)show(dest);else location.hash=dest;
}
units.forEach((id,i)=>{
 const unit=$(id), quiz=questions.length&&i>=units.length-2;
 if(quiz){
  const set=questions.filter(q=>q.level===(i===units.length-2?'basic':'advanced'));
  groups.set(id,set);
  if(!unit.querySelector('h2'))unit.insertAdjacentHTML('afterbegin','<h2>'+esc(labels[i])+' · '+set.length+'문항</h2>');
  const target=document.createElement('div');target.className='question-panel';unit.append(target);
  for(const q of set){
   q.unit=id;
   sections.set(q.id,{target:anchor(q),title:q.prompt,desc:labels[i]+' · '+number(q.num),text:q.prompt+' '+q.choices.join(' ')});
  }
  mountList(target,set,'study',refreshNotes);
 }else{
  const cards=all(page==='quick'?'h2,h3':'.card h3,.task-title h2,.sidebox h3,.term>b:first-child',unit);
  if(!cards.length&&unit.querySelector('h2'))cards.push(unit.querySelector('h2'));
  cards.forEach((h,j)=>{
   const parent=h.closest('.term,.sidebox,.card,.task-block')||h.parentElement;
   const name='concept-'+id+'-'+j;
   const title=h.textContent.trim().replace(/★+/g,'');
   h.id=h.id||name;h.classList.add('savable');
   if(h.closest('.task-title')){
    const heading=document.createElement('span');
    heading.append(...h.childNodes);h.append(heading);
   }
   sections.set(name,{target:h.id,title,desc:labels[i],text:parent.textContent});
   h.append(reviewButton(name,title));
  });
  const bottom=document.createElement('div');bottom.className='end';
  if(lessons.includes(id)&&!unit.querySelector('[data-complete]')){
   bottom.innerHTML='<button class="outline complete-btn" data-complete="'+id+'">학습 완료 표시</button>';
  }
  if(!unit.querySelector('.chapter-foot')&&units[i+1])bottom.insertAdjacentHTML('beforeend','<a class="primary" href="#'+units[i+1]+'">'+esc(labels[i+1])+icon('right')+'</a>');
  if(bottom.childElementCount)unit.append(bottom);
 }
});
all('[data-complete]').forEach(b=>b.onclick=()=>markDone(b.dataset.complete));
all('[data-go],[data-link-anchor],[data-jump]').forEach(b=>b.onclick=()=>openTarget(b.dataset.go||b.dataset.linkAnchor||b.dataset.jump));
all('.table-wrap').forEach(w=>{
 w.tabIndex=0;w.setAttribute('role','region');
 if(!w.hasAttribute('aria-label'))w.setAttribute('aria-label','표 · 좌우 스크롤');
});
if($('term-search'))$('term-search').oninput=e=>{
 let count=0;
 all('.term').forEach(t=>{
  t.hidden=!t.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());
  if(!t.hidden)count++;
 });
 $('term-empty').hidden=!!count;$('term-count').textContent=count+'개';
};
$('find').onclick=()=>{
 dialog('이 노트에서 검색','<input autofocus type="search" id="query" placeholder="개념, 서비스 또는 문제 검색" aria-label="검색어"><div id="hits"></div>');
 const search=()=>{
  const term=$('query').value.trim().toLowerCase(),hits=$('hits');hits.replaceChildren();
  for(const it of sections.values()){
   if(it.text.toLowerCase().includes(term))hits.append(entry(it.target,it.title,it.desc));
  }
  if(!hits.childElementCount)hits.textContent='검색 결과가 없습니다.';
 };
 $('query').oninput=search;search();$('query').focus();
};
 $('menu').onclick=()=>dialog('학습 목차',navigation().replace('id="printNote"','data-print'),true);
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]');
 if(link){
  e.preventDefault();
  if(link.hash==='#content'){goTop();$('content').tabIndex=-1;$('content').focus({preventScroll:true})}
  else openTarget(link.hash.slice(1));
 }
 if(e.target.closest('#printNote,[data-print]')){modal.close();window.print()}
});
document.addEventListener('markers',()=>{refreshNotes();if(current==='saved')collection(current)});
window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
window.addEventListener('beforeprint',()=>all('.unit .q-card').forEach(el=>el.detailsOpen?.(true)));
window.addEventListener('afterprint',()=>all('.unit .q-card').forEach(el=>{
 const q=lookup.get(el.id.slice(5));if(q&&!graded(q))el.detailsOpen(false);
}));
show(location.hash.slice(1)||state.last||units[0],false);
