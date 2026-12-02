import { createRequire } from "node:module";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium } = require("playwright");
const OUT = new URL("../screenshots/c1/", import.meta.url).pathname;
const B = "http://127.0.0.1:4173";
const b = await chromium.launch({executablePath: process.env.CHROME});
const out = {};
async function run(label, url, opts={}) {
  const p = await b.newPage({ viewport:{width:1080,height:1920} });
  const reqs=[], failed=[], errs=[];
  p.on("request", r=>reqs.push(r.url())); p.on("requestfailed", r=>failed.push(r.url()+" "+r.failure()?.errorText));
  p.on("response", r=>{ if(r.status()>=400) failed.push(r.url()+" HTTP "+r.status()); });
  p.on("console", m=>{ if(m.type()==="error"||m.type()==="warning") errs.push(m.type()+": "+m.text()+" @"+(m.location()?.url||"")); }); p.on("pageerror", e=>errs.push("pageerror "+e));
  await p.goto(B+url);
  const t0 = Date.now(); let tPlay=null, tEnd=null, last=null;
  if (opts.shot) { await p.waitForTimeout(opts.shotAt); await p.mouse.move(540,1500); await p.mouse.move(560,1510); await p.waitForTimeout(500); await p.screenshot({path: OUT+opts.shot+".png"}); }
  if (opts.timing) {
    while (Date.now()-t0 < opts.timing) {
      const s = await p.evaluate(()=>({state:__chispa.state,wall:__chispa.wallMs,dur:__chispa.durationMs}));
      last=s;
      if (s.state==="playing" && tPlay===null) tPlay=Date.now();
      if (s.state==="ended") { tEnd=Date.now(); break; }
      await p.waitForTimeout(50);
    }
  } else await p.waitForTimeout(opts.wait||3000);
  const fonts = await p.evaluate(async()=>{ await document.fonts.ready; return [...document.fonts].map(f=>`${f.family}|${f.status}|${f.weight}`); });
  const origins = [...new Set(reqs.map(u=>new URL(u).origin))];
  const urls = [...new Set(reqs.map(u=>new URL(u).pathname+new URL(u).search))];
  out[label]={origins,nreq:reqs.length,urls,failed,errs,fonts,tPlay,tEnd,elapsed: tPlay&&tEnd?(tEnd-tPlay)/1000:null,last};
  await p.close();
}
await run("birthday","/",{shot:"v-live-birthday",shotAt:9000,wait:2000});
await run("team","/?session=party-team",{shot:"v-live-team",shotAt:12000,wait:2000});



await run("long-fit60","/?session=long-session&fit=60",{timing:90000});
await run("birthday-16x","/?speed=16",{timing:120000});
await b.close();
console.log(JSON.stringify(out,null,1));
