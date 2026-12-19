// The original two answer stores remain authoritative for practice.
const page=cfg.page, catalog=cfg.catalog, info=catalog[page];
const legacyKeys={foundation:'aip-c01-foundation-v1',bank:'aws-aip-c01-mock-148-v1'};
const isObject=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const metaKey=id=>ns+'.'+id;
const ownKeys=[...Object.keys(catalog).map(metaKey),ns+'.theme',ns+'.large',
               ...Object.values(legacyKeys),'aip-c01-study-theme'];
const baseCopy=ns+'.original', previousCopy=ns+'.beforeRestore';
const getRaw=k=>storage(k)??null;
const snapshot=()=>Object.fromEntries(ownKeys.map(k=>[k,getRaw(k)]).filter(([,v])=>v!==null));
const notice=msg=>{$('unsaved').hidden=false;$('unsaved').textContent=msg};
const damage=new Set();
const observed=new Map();
function loadRecord(k) {
 const raw=getRaw(k);
 observed.set(k,raw);
 if(raw===null)return {};
 try{
  const record=JSON.parse(raw);
  if(isObject(record))return record;
 }catch{}
 damage.add(k);
 notice('저장 기록을 읽지 못했습니다. 해당 기록은 덮어쓰지 않습니다. 먼저 백업 파일을 확인하세요.');
 return {};
}
function persist(k,obj){
 if(damage.has(k))return false;
 try{
  if(observed.has(k)&&localStorage.getItem(k)!==observed.get(k)){
   notice('다른 탭에서 기록이 변경되어 이 창의 저장을 멈췄습니다. 새로고침하면 최신 기록으로 이어집니다.');
   return false;
  }
  const next=JSON.stringify(obj);
  localStorage.setItem(k,next);
  if(observed.has(k))observed.set(k,next);
  return true;
 }catch{
  notice('저장 공간을 사용할 수 없습니다. 이 창을 닫으면 새 기록을 잃을 수 있습니다.');
  return false;
 }
}
function initRecord(obj){
 for(const k of ['done','saved','flags','answers','retry']){
  if(!isObject(obj[k]))obj[k]={};
 }
 return obj;
}
state=initRecord(loadRecord(key));
const loaded=Object.fromEntries(Object.entries(legacyKeys).map(([name,k])=>[name,loadRecord(k)]));
const legacy=loaded[page];
if(legacy && (['answers','drafts'].some(k=>k in legacy&&!isObject(legacy[k])) ||
   ('completed' in legacy&&!Array.isArray(legacy.completed)))){
 damage.add(legacyKeys[page]);
 notice('기존 답안 형식을 확인할 수 없습니다. 원본은 보존한 채 이 창에서만 풀이할 수 있습니다.');
}
const originals=Object.fromEntries(Object.values(legacyKeys).concat('aip-c01-study-theme')
 .map(k=>[k,getRaw(k)]).filter(([,v])=>v!==null));
if(Object.keys(originals).length && getRaw(baseCopy)===null)persist(baseCopy,originals);
function update(){
 state.updated=Date.now();
 persist(key,state);
}
const previousTheme=page==='full'?getRaw('aip-c01-study-theme'):loaded.foundation.theme||getRaw('aip-c01-study-theme');
if(!getRaw(ns+'.theme') && ['light','dark'].includes(previousTheme)){
 root.dataset.theme=previousTheme;color();
}
$('theme').onclick=()=>{
 const theme=root.classList.contains('night')?'light':'dark';
 root.dataset.theme=theme;storage(ns+'.theme',theme);color();
 if(page==='foundation'){legacy.theme=theme;persist(legacyKeys.foundation,legacy)}
 if(page==='full')storage('aip-c01-study-theme',theme);
};
function confirmAction(title,description,action,apply){
 dialog(title,'<p>'+esc(description)+'</p><div class="actions"><button class="outline" id="no" autofocus>취소</button><button class="primary" id="yes">'+esc(action)+'</button></div>');
 $('no').onclick=()=>modal.close();
 $('yes').onclick=()=>{modal.close();apply()};
}
function valid(records){
 if(!isObject(records)||!Object.keys(records).length)throw Error();
 for(const [k,v] of Object.entries(records)){
  if(!ownKeys.includes(k)||typeof v!=='string')throw Error();
  if(k===ns+'.large'){if(!['0','1'].includes(v))throw Error();continue}
  if(k===ns+'.theme'||k==='aip-c01-study-theme'){if(!['light','dark'].includes(v))throw Error();continue}
  const obj=JSON.parse(v);
  if(!isObject(obj))throw Error();
  for(const k of ['done','answers','drafts','saved','flags','retry','real']){
   if(obj[k]!==undefined&&!isObject(obj[k]))throw Error();
  }
  if(obj.completed!==undefined&&!Array.isArray(obj.completed))throw Error();
  if(obj.real&&(!isObject(obj.real.answers)||!isObject(obj.real.flags)))throw Error();
 }
 return records;
}
function restore(records){
 try{valid(records)}catch{return notice('이 학습실의 백업 파일인지 확인하세요. 현재 기록은 그대로입니다.')}
 confirmAction('기록 복원','선택한 백업에 포함된 항목만 덮어씁니다. 현재 기록은 이 브라우저에 별도로 보관합니다.','복원',()=>{
  const before=snapshot();
  if(!persist(previousCopy,before))return;
  try{
   for(const [k,v] of Object.entries(records))localStorage.setItem(k,v);
  }catch{
   for(const k of Object.keys(records))storage(k,before[k]??null);
   notice('복원 중 저장 오류가 발생했습니다. 저장 공간을 확인하세요.');return;
  }
  location.reload();
 });
}
$('backup').onclick=()=>{
 dialog('기록 백업·복원','<p>이 브라우저의 AIP-C01 답안, 진도, 북마크와 설정을 JSON 파일로 보관합니다. 다른 기기에서는 이 파일을 불러오세요.</p>'+
 '<div class="backup-actions"><button id="download" class="primary">백업 파일 저장</button>'+
 '<button id="import" class="outline">백업 파일 불러오기</button><input hidden type="file" id="file" accept=".json,application/json">'+
 (getRaw(baseCopy)?'<button id="original" class="outline">기존 학습 기록 사본 복원</button>':'')+
 (getRaw(previousCopy)?'<button id="undo" class="outline">직전 복원 전 기록 불러오기</button>':'')+
 '</div><p id="message" role="status"></p>');
 $('download').onclick=()=>{
  const data={format:'aip-c01-1',savedAt:new Date().toISOString(),records:snapshot()};
  if(!Object.keys(data.records).length){$('message').textContent='아직 저장한 기록이 없습니다.';return}
  const a=document.createElement('a');
  a.download='aip-c01-'+data.savedAt.slice(0,10)+'.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 };
 $('import').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(data.format!=='aip-c01-1')throw Error();
   restore(valid(data.records));
  }catch{$('message').textContent='올바른 AIP-C01 백업 파일을 선택하세요.'}
 };
 if($('original'))$('original').onclick=()=>restore(readState(baseCopy));
 if($('undo'))$('undo').onclick=()=>restore(readState(previousCopy));
};
const bar=(caption,n,total)=>'<div class="progress-label"><strong>'+esc(caption)+'</strong><span><b>'+n+'</b> / '+total+'</span></div>'+
 '<progress aria-label="'+esc(caption)+'" value="'+n+'" max="'+total+'"></progress>';
function goTop(){window.scrollTo({top:0,behavior:'instant'})}
function navActive(hash){
 all('.modes a').forEach(a=>{if(a.hash===hash)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
}
