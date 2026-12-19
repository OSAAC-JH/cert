function refresh(){
 let latest=0,link='';
 for(const item of cfg.items){
  const s=readState(item.key),el=$(item.id);
  if(s.updated>latest){latest=s.updated; link=el.getAttribute('href')}
  const done=Object.values(s.done||{}).filter(Boolean).length;
  const count=s.answeredCount??Object.keys(s.answers||{}).length;
  const caption=el.querySelector('.meta'),bar=el.querySelector('progress');
  if(item.kind==='note'){
   caption.textContent='학습 '+done+' / '+item.sections+'절'+(item.count?'  ·  풀이 '+count+' / '+item.count+'문항':'');
   bar.value=done+count;
  }else{
   caption.textContent=s.submitted?'제출 완료 · '+s.score+'점':(s.started?'응시 중 · '+count+' / '+item.count+'문항':'시작 전 · '+item.count+'문항');
   bar.value=s.submitted?item.count:count;
  }
 }
 if(link){$('last').href=link;$('last').innerHTML='이어서 학습하기 '+icon('right')}
}
refresh();
window.addEventListener('storage',refresh);
window.addEventListener('pageshow',refresh);
