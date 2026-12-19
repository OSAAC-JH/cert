// Run from the cert root after python scripts/build_site.py. Requires Playwright.
const {chromium}=require('playwright'), http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../_site/aip-c01');
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost/').pathname).replace(/^\/cert\/aip-c01\//,'');
 const file=path.resolve(root,rel||'index.html');
 if(!file.startsWith(root+path.sep)||!file.endsWith('.html')||!fs.existsSync(file))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync(file));
});
async function run(test){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.KIT_CHROMIUM||undefined});
 try{
  const base=process.env.AIP_LIVE||'http://127.0.0.1:'+server.address().port+'/cert/aip-c01/';
  const ctx=await browser.newContext({locale:'ko-KR',acceptDownloads:true,viewport:{width:1280,height:900}});
  const p=await ctx.newPage(), errors=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
  const go=async(uri='')=>{
   const r=await p.goto(base+uri,{waitUntil:'load'});assert.equal(r.status(),200);
   await p.waitForSelector('#config',{state:'attached'});
  };
  await go();
  const config=await p.evaluate(()=>JSON.parse(document.getElementById('config').textContent));
  const urls=Object.fromEntries(Object.entries(config.catalog).map(([id,item])=>[id,item.path]));
  await test(p,go,urls,ctx);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close()}
}
exports.run=run;
if(require.main===module)run(async(p,go,urls)=>{
 for(const [name,url] of Object.entries({home:'',...urls})){
  await go(url);
  console.log(name,await p.title(),await p.locator('.q-card').count());
  for(const width of [1280,390,320]){
   await p.setViewportSize({width,height:850});
   if(process.env.AIP_SHOTS&&width!==320)await p.screenshot({path:path.join(process.env.AIP_SHOTS,name+width+'.png')});
   const overflow=async()=>p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1?
    [document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&!e.closest('.table-wrap')).map(e=>[e.tagName,e.className,e.id]).slice(0,5)]:null);
   assert.equal(await overflow(),null,name+' overflow at '+width);
   if(['quick','full','foundation'].includes(name)){
    for(const id of await p.evaluate(()=>JSON.parse(document.getElementById('config').textContent).units)){
     await p.evaluate(id=>{location.hash=id},id);
     await p.waitForSelector('#'+id+':not([hidden])',{state:'attached'});
     assert.equal(await overflow(),null,name+' '+id+' overflow at '+width);
    }
    await p.evaluate(()=>location.hash=document.querySelector('.unit').id);
   }
  }
 }
}).catch(e=>{console.error(e);process.exitCode=1});
