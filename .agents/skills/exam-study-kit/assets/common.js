const $=(id)=>document.getElementById(id), all=(s,e=document)=>Array.from(e.querySelectorAll(s));
const icon=k=>'<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-'+k+'"/></svg>';
const cfg=JSON.parse($('config').textContent);
const key=cfg.key, ns=cfg.namespace, root=document.documentElement, sys=matchMedia('(prefers-color-scheme:dark)');
function storage(k,value) {
 try {
  if(value===undefined)return localStorage.getItem(k);
  if(value===null)localStorage.removeItem(k);else localStorage.setItem(k,value);
 } catch { $('unsaved').hidden=false; }
}
function readState(id){
 try{const s=JSON.parse(storage(id)||'{}');return s&&typeof s==='object'&&!Array.isArray(s)?s:{}}catch{return {}}
}
let state=readState(key);
function save(){
 state.updated=Date.now();
 storage(key,JSON.stringify(state));
}
function announce(t){$('live').textContent=t}
function color(){
 const dark=root.dataset.theme?root.dataset.theme==='dark':sys.matches;
 root.style.colorScheme=dark?'dark':'light';
 root.classList.toggle('night',dark);
 const b=$('theme'); b.innerHTML=icon(dark?'sun':'moon');
 b.title=(dark?'라이트':'다크')+' 모드로 전환'; b.setAttribute('aria-label',b.title);
}
color();sys.addEventListener('change',color);
$('theme').onclick=()=>{
 const dark=!root.classList.contains('night');
 if(dark===sys.matches)delete root.dataset.theme;else root.dataset.theme=dark?'dark':'light';
 storage(ns+'.theme',root.dataset.theme||null);color();
};
function size(){
 $('size').setAttribute('aria-pressed',root.classList.contains('large'));
 $('size').title=root.classList.contains('large')?'본문 글자 기본 크기':'본문 글자 크게';
}
size();
$('size').onclick=()=>{
 storage(ns+'.large',root.classList.toggle('large')?'1':'0');size();window.dispatchEvent(new Event('resize'));
};
const number=n=>String(n).padStart(2,'0'), button=(text,cls,cmd)=>'<button class="'+cls+'" data-action="'+cmd+'">'+text+'</button>';
function esc(t){const s=document.createElement('span');s.textContent=t;return s.innerHTML}
const modal=$('modal'),body=$('d-body');
function dialog(title,html,drawer=false){
 $('modalTitle').textContent=title;modal.classList.toggle('drawer',drawer);body.innerHTML=html;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
$('close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{
 if(e.target!==modal)return;const r=modal.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
