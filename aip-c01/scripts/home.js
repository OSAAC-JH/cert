const searchBox=$('filter');
$('lens').innerHTML=icon('search');
function refreshHome(){
 const report={read:0,practice:0,tests:0};
 let newest=0,resume='',started=false,firstOpen='';
 for(const e of all('.shelf'))e.replaceChildren();
 function card(item,id,index,details,percent,subtitle){
  const kind=item.lessons||item.kind==='notes'?'notes':'mocks';
  const el=document.createElement('a');
  el.className='summary';el.href=item.path;
  el.innerHTML='<div class="meta"><span class="tile">'+icon(['book','papers','list','pencil','chart','grid'][index]||'book')+'</span>'+
   '<span>'+esc(subtitle)+'</span>'+icon('chev')+'</div><h3>'+esc(item.title)+'</h3><p>'+esc(item.intro||'')+'</p>'+
   '<div class="card-count">'+esc(details)+'</div><progress aria-label="'+esc(item.title)+' 진도" value="'+percent+'" max="100"></progress>';
  $(kind).querySelector('.shelf').append(el);
 }
 Object.entries(catalog).forEach(([id,item],i)=>{
  const data=readState(metaKey(id)),old=readState(legacyKeys[id]||metaKey(id));
  const done=id==='foundation'?new Set(Array.isArray(old.completed)?old.completed:[]).size:Object.values(data.done||{}).filter(Boolean).length;
  const studied=Object.keys(old.answers||{}).filter(k=>id==='bank'?Array.isArray(old.answers[k]):old.answers[k]?.graded);
  const count=studied.length;
  const real=data.real;
  const submitted=Array.isArray(real?.completed)?real.completed:[];
  const answered=submitted.length;
  const covered=new Set([...studied,...submitted]).size;
  report.read+=done;
  if(item.lessons)report.practice+=count;else report.tests+=covered;
  const total=item.lessons+item.count,touched=done+covered;
  const label=item.lessons?'학습 '+done+' / '+item.lessons+(item.count?'　풀이 '+count+' / '+item.count:''):
   '학습 '+count+' / '+item.count+(real?.submitted?'　실전 '+real.score+'점':real?'　실전 '+answered+' / '+item.count:'　실전 시작 전');
  card(item,id,i,label,Math.round(touched*100/total),item.count?item.count+'문항':'요약 노트');
  if(!firstOpen && touched<total && touched>0)firstOpen=item.path;
  if(touched>0)started=true;
  if(Number(data.updated)>newest){
   newest=Number(data.updated);resume=item.path+(/^[a-z0-9-]+$/.test(data.last||'')?'#'+data.last:'');
  }
 });
 for(const item of cfg.extras)card(item,'',10,'자료 열기',0,'추가 자료');
 $('reading').innerHTML=bar('학습 진도',report.read,20);
 $('practice').innerHTML=bar('연습문제',report.practice,170);
 $('tests').innerHTML=bar('모의고사',report.tests,228);
 $('last').href=resume||firstOpen||catalog.foundation.path;
 $('last').innerHTML=(started||resume?'이어서 학습하기':'학습 시작하기')+icon('right');
 filterHome();
}
function filterHome(){
 const term=searchBox.value.trim().toLowerCase(),hash=location.hash;
 navActive(hash);
 all('.shelf a').forEach(a=>a.hidden=!a.textContent.toLowerCase().includes(term));
 for(const id of ['notes','mocks']){
  $(id).hidden=(!term && ['#notes','#mocks'].includes(hash) && '#'+id!==hash) || !$(id).querySelector('a:not([hidden])');
 }
 $('no-results').hidden=!$('notes').hidden||!$('mocks').hidden;
}
searchBox.oninput=filterHome;
window.addEventListener('hashchange',()=>{searchBox.value='';filterHome();goTop()});
window.addEventListener('pageshow',refreshHome);
window.addEventListener('storage',refreshHome);
refreshHome();
