import assert from "node:assert/strict";
import test from "node:test";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const cli = resolve("node_modules/wrangler/bin/wrangler.js");
const migration = resolve("wrangler.local.json");
const vite = resolve("node_modules/vite/bin/vite.js");

// A fresh local database, never the developer's or deployed app's database.
test("standalone ReceptTár starts empty and saves a recipe and image", {timeout: 240000}, async () => {
  const state = await mkdtemp(join(tmpdir(), "recepttar-test-"));
  const env = {...process.env, WRANGLER_SEND_METRICS:"false", WRANGLER_LOG_PATH:join(state,"logs"), XDG_CONFIG_HOME:state};
  let child;
  try {
    const init=spawnSync(process.execPath,[cli,"d1","migrations","apply","DB","--local","--config",migration,"--persist-to",state],{env,encoding:"utf8",timeout:90000});
    assert.equal(init.status,0,init.stderr || init.stdout);
    const net=createServer();net.listen(0,"127.0.0.1");await once(net,"listening");const port=net.address().port;await new Promise(r=>net.close(r));
    const url=`http://127.0.0.1:${port}`;
    child=spawn(process.execPath,[vite,"--host","127.0.0.1","--port",String(port),"--strictPort"],{env:{...env,RECEPTTAR_LOCAL_STATE:state},stdio:["ignore","pipe","pipe"]});
    let logs="";child.stdout.on("data",b=>logs+=b);child.stderr.on("data",b=>logs+=b);
    let home;
    for(let i=0;i<200;i++){if(child.exitCode!==null)break;try{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(r.ok){home=await r.text();break;}}catch{}await delay(400);}
    assert.ok(home,logs.slice(-4000));assert.match(home,/ReceptTár/);assert.doesNotMatch(home,/sample-/);
    const first=await fetch(url+"/api/recipes");assert.equal(first.status,200);assert.deepEqual((await first.json()).recipes,[]);
    const payload={id:"synthetic-recipe",name:"Teszt recept",category:"Egyéb",prepTime:10,servings:2,ingredients:[{amount:"1",unit:"db",name:"teszt hozzávaló"}],steps:["Teszt lépés"]};
    const post=await fetch(url+"/api/recipes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});assert.equal(post.status,201);
    const patch=await fetch(url+"/api/recipes/synthetic-recipe",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({favorite:true})});assert.equal(patch.status,200);
    const form=new FormData();form.append("image",new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1cAAAAASUVORK5CYII=","base64")],{type:"image/png"}),"synthetic.png");
    const upload=await fetch(url+"/api/images",{method:"POST",body:form});assert.equal(upload.status,200);const image=await upload.json();const get=await fetch(url+image.url);assert.equal(get.status,200);assert.equal(get.headers.get("content-type"),"image/png");
    const put=await fetch(url+"/api/recipes/synthetic-recipe",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,name:"Teszt recept módosítva",image:image.url,favorite:true})});assert.equal(put.status,200);
    const list=await (await fetch(url+"/api/recipes")).json();assert.equal(list.recipes.length,1);assert.equal(list.recipes[0].name,"Teszt recept módosítva");assert.equal(list.recipes[0].favorite,true);assert.equal(list.recipes[0].image,image.url);
    const shared=await fetch(url+"/api/recipes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,id:"second-recipe",image:image.url})});assert.equal(shared.status,201);
    const remove=id=>fetch(url+"/api/recipes/"+id,{method:"DELETE"});
    assert.equal((await remove("synthetic-recipe")).status,200);assert.equal((await fetch(url+image.url)).status,200,"a photo used by another recipe stays");
    assert.equal((await remove("second-recipe")).status,200);assert.equal((await fetch(url+image.url)).status,404,"an unused photo is deleted");
    assert.equal((await remove("second-recipe")).status,404);
    assert.deepEqual((await (await fetch(url+"/api/recipes")).json()).recipes,[]);
  } finally {
    if(child && child.exitCode===null){child.kill("SIGTERM"); await Promise.race([once(child,"exit"),delay(3000)]);if(child.exitCode===null)child.kill("SIGKILL");}
    await rm(state,{recursive:true,force:true});
  }
});
