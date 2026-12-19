const main=$('content');
navActive('#mocks');
if(!isObject(state.real)||!isObject(state.real.answers)||!isObject(state.real.flags))delete state.real;
let active=location.hash==='#exam'?'exam':location.hash==='#study'?'study':
 (state.last==='exam'?'exam':'study');
function modeLink(mode){
 active=mode;state.last=mode;update();
 history.replaceState(null,'','#'+mode);renderExam();goTop();
}
function renderExam(){
 const practice=active==='study';
 const real=state.real;
 const start=questions.find(q=>q.id===real?.last)||questions[0];
 main.innerHTML='<div class="reading-head"><div><div class="eyebrow">AIP-C01　/　'+info.count+'문항</div>'+
 '<h1>'+esc(info.title)+'</h1></div>'+(bank?'<select id="language" aria-label="문제 언어"><option value="ko">한국어</option><option value="en">English</option></select>':'')+'</div>'+
 '<div class="mode-row"><div class="switch"><button id="study" aria-pressed="'+practice+'">학습 모드</button>'+
 '<button id="exam" aria-pressed="'+!practice+'">실전 모드</button></div><span>'+
 (practice?'문항별 채점 · 오답 복습':'제출 후 채점 · 학습 기록과 별도 저장')+'</span></div>'+
 '<div id="stage"></div>';
 $('study').onclick=()=>modeLink('study');$('exam').onclick=()=>modeLink('exam');
 if(bank){
  $('language').value=language();
  $('language').onchange=e=>{
   const visible=all('.q-card:not([hidden])').find(x=>x.getBoundingClientRect().bottom>125);
   const focusId=visible?.id,y=visible?.getBoundingClientRect().top;
   const filter=main.querySelector('[data-filter][aria-pressed=true]')?.dataset.filter;
   store.language=e.target.value;persist(legacyKeys.bank,store);
   renderExam();
   if(filter)main.querySelector('[data-filter="'+filter+'"]')?.click();
   if(focusId&&$(focusId))window.scrollBy(0,$(focusId).getBoundingClientRect().top-y);
  };
 }
 const stage=$('stage');
 if(practice){
  stage.className='question-panel';mountList(stage,questions);
  return;
 }
 if(!real){
  stage.innerHTML='<section class="empty"><h2>실전 모의고사</h2>'+
  '<p>총 '+info.count+'문항 · 시간 제한 없음 · 문항별 동일 배점</p>'+
  '<p>제출 전에는 답을 바꾸고 검토할 문제를 표시할 수 있습니다.<br>미응답과 선택 개수가 부족한 문항은 0점입니다.</p>'+
  '<button class="primary" id="begin">모의고사 시작 '+icon('right')+'</button></section>';
  $('begin').onclick=()=>{
   state.real={answers:{},flags:{},started:Date.now(),last:questions[0].id,completed:[]};
   state.last='exam';update();renderExam();goTop();
  };
 }else if(real.submitted){
  const {ok,wrong,left}=summary(questions,'report');
  stage.innerHTML='<div class="practice"><div class="eyebrow">실전 모드 · 제출 완료</div><h2>'+Number(real.score)+'점</h2>'+
   '<p>정답 '+ok+' · 오답 '+wrong+' · 미응답 '+left+'</p><p>학습용 정답률 기준으로 계산한 점수입니다.</p>'+
   '<button class="outline" id="restart">다시 응시</button></div><div id="results" class="question-panel"></div>';
  $('restart').onclick=()=>confirmAction('다시 응시','현재 실전 답안과 점수를 초기화합니다. 학습 모드 기록은 유지됩니다.','다시 응시',()=>{
   delete state.real;update();renderExam();
  });
  mountList($('results'),questions,'report');
 }else{
  stage.innerHTML='<div class="practice" id="status"></div><div id="current"></div>'+
   '<div class="switcher"><button class="outline" id="prev">이전</button><button class="outline" id="numbers">문제 번호</button>'+
   '<button class="primary" id="next">다음</button><button class="outline" id="submit">제출하기</button></div>';
  function progress(){
   $('status').innerHTML=bar('실전 응답',summary(questions,'test').count,questions.length);
  }
  function move(q,scroll=true){
   const i=questions.indexOf(q);
   real.last=q.id;state.last='exam';update();
   $('current').replaceChildren(drawCard(q,'test',progress));
   $('prev').disabled=!i;$('next').disabled=i===questions.length-1;
   $('prev').onclick=()=>move(questions[i-1]);$('next').onclick=()=>move(questions[i+1]);
   if(scroll){$('current').firstElementChild.focus({preventScroll:true});goTop()}
  }
  $('numbers').onclick=()=>showNumbers(questions,'test',move);
  $('submit').onclick=()=>{
   const s=summary(questions,'test');
   confirmAction('답안 제출','미응답 '+s.left+'개 · 검토 표시 '+Object.values(real.flags).filter(Boolean).length+'개. 제출한 뒤에는 답안을 바꿀 수 없습니다.','제출 확정',()=>{
    real.submitted=true;real.score=Math.round(s.ok*10000/questions.length)/100;update();renderExam();goTop();
   });
  };
  move(start,false);progress();
 }
}
renderExam();
const deepLink=location.hash.slice(1);
if(/^q\d+$/.test(deepLink))$(deepLink)?.scrollIntoView();
