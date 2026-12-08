const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium,expect}=require('@playwright/test');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
(async()=>{
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const file=path.resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,channel:'chrome'});const errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1440,height:920}});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await expect(page.getByRole('button',{name:'添加组件'})).toBeVisible();
    if(await page.evaluate(()=>typeof window.__diagramQA!=='undefined'))throw new Error('Development helper leaked into production');
    await page.getByRole('button',{name:'添加组件'}).click();await page.getByRole('button',{name:'节点卡片',exact:true}).click();await page.getByRole('button',{name:'更多',exact:true}).click();
    const wait=page.waitForEvent('download');await page.getByRole('button',{name:'导出 Excalidraw',exact:true}).click();
    const download=await wait;const output=path.join(root,'qa/production.excalidraw');await download.saveAs(output);
    const data=JSON.parse(fs.readFileSync(output,'utf8'));
    if(!data.elements.some(e=>e.customData?.componentType==='node-card'&&!e.id.startsWith('sample-')))throw new Error('Production insertion not persisted in export');
    if(errors.length)throw new Error(errors.join('\n'));
    fs.writeFileSync(path.join(root,'qa/production-validation.json'),JSON.stringify({passed:true,checks:['Built application loads','Production component insertion is exported','No development helper exposed','No uncaught browser errors'],elements:data.elements.length},null,2));
    console.log('Production smoke check passed.');
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
