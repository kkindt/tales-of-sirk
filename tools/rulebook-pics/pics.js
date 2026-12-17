const {chromium}=require('playwright');const fs=require('fs');const R='/home/claude/tales-of-sirk/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--allow-file-access-from-files']});
const pg=await b.newPage({viewport:{width:700,height:900},deviceScaleFactor:2});
pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.route('**/*',r=>{const u=r.request().url();if(!u.startsWith('file:'))return r.abort();
 if(u.endsWith('/ui.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(R+'ui.js','utf8').replace('window.SIRKUI = {','window.XA={classArt:classArt,bossArt:bossArt};window.SIRKUI = {')});r.continue();});
await pg.goto('file://'+R+'index.html');await pg.waitForTimeout(400);
await pg.addScriptTag({path:''+__dirname+'/fig.js'});
const names=await pg.evaluate(()=>window.buildFigs());await pg.waitForTimeout(200);
for(const n of names){await pg.locator('#fig-'+n).screenshot({path:__dirname+'/'+n+'.png'});}
await b.close();console.log(names.join(' '));})();
