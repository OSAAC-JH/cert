// Exercise every answer via DOM controls in a fresh, isolated browser context.
const assert=require('node:assert/strict');
const {run}=require('./preview.cjs');
run(async(p,go,urls)=>{
 let total=0,multi=0;
 for(const [name,path] of Object.entries(urls)){
  if(name==='quick')continue;
  await go(path);
  const results=await p.evaluate(()=>{
   const data=JSON.parse(document.getElementById('config').textContent).raw;
   const raw=data[0].level?['basic','advanced'].flatMap(level=>data.filter(q=>q.level===level)):data;
   const cards=[...document.querySelectorAll('.q-card')];
   if(cards.length!==raw.length)throw Error('Question count');
   let multiple=0;
   cards.forEach((card,n)=>{
    const row=raw[n],source=row.ko||row;
    if(row.level)assertNumber();
    function assertNumber(){
     const index=raw.slice(0,n+1).filter(item=>item.level===row.level).length;
     if(card.id!=='quiz-'+row.level+'-'+String(index).padStart(2,'0'))throw Error('numbering '+card.id);
    }
    const input=source.options||source.o||source.choices.map(c=>c.text);
    const answer=source.answer||source.a||source.answers.map(label=>source.choices.findIndex(c=>c.label===label));
    const buttons=[...card.querySelectorAll('.q-option')];
    if(card.querySelector('.q-text').textContent!==(source.q||source.prompt||source.question))throw Error('prompt '+card.id);
    if(!input.every((t,i)=>buttons[i].querySelector('span').textContent===t))throw Error('options '+card.id);
    if(answer.length>1)multiple++;
    for(const i of [...answer].reverse())buttons[i].click();
    if(answer.length>1&&card.querySelector('.correct'))throw Error('premature grade '+card.id);
    if(!card.querySelector('.submit-one').hidden)card.querySelector('.submit-one').click();
    if(card.querySelectorAll('.correct').length!==answer.length||card.querySelector('.wrong')||card.querySelector('.explain').hidden)throw Error('grading '+card.id);
    const feedback=card.querySelector('.explain').textContent;
    if(row.why&&!row.why.every(t=>feedback.includes(t)))throw Error('rationale '+card.id);
    if(row.e&&!feedback.includes(row.e))throw Error('explanation '+card.id);
   });
   return [cards.length,multiple];
  });
  total+=results[0];multi+=results[1];
  await p.reload();
  assert.equal(await p.locator('.q-card:has(.correct)').count(),results[0]);
  console.log('PASS',name,...results);
 }
 assert.deepEqual([total,multi],[398,43]);
 await go();assert.match(await p.innerText('#practice'),/170\s*\/\s*170/);
 assert.match(await p.innerText('#tests'),/228\s*\/\s*228/);
 console.log('PASS',total,'items,',multi,'multi-select questions. Reload and combined progress verified.');
 for(const width of [1100,390,320]){
  await p.setViewportSize({width,height:844});
  await p.evaluate(()=>{localStorage.removeItem('aws-aip-c01-mock-148-v1');localStorage.removeItem('exam-kit.v1.cert-aip-c01.bank')});
  await go(urls.bank);
  const displacement=await p.evaluate(()=>{
   const changes=[];
   const select=selector=>{
    const button=document.querySelector(selector);
    button.scrollIntoView({block:'center'});
    const y=scrollY,card=button.closest('article'),top=card.getBoundingClientRect().top;
    button.click();
    changes.push([Math.abs(scrollY-y),Math.abs(top-card.getBoundingClientRect().top)]);
   };
   select('#q8 .q-option:first-child');select('#q8 .q-option:first-child');
   select('#q8 .q-option:first-child');select('#q8 .q-option:nth-child(4)');
   select('#q8 .submit-one');select('#q100 .q-option:first-child');select('#q148 .q-option:first-child');
   return Math.max(...changes.flat());
  });
  assert.ok(displacement<=1,'unexpected movement '+width+' '+displacement);
  console.log('PASS',width,'px, max scroll change',displacement);
 }
}).catch(e=>{console.error(e);process.exitCode=1});
