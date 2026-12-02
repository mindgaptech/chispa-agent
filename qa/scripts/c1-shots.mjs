import { createRequire } from "node:module";
const require = createRequire(process.env.PW_DIR + "/");
const { chromium } = require("playwright");
const OUT = new URL("../screenshots/c1/", import.meta.url).pathname;
const B = "http://127.0.0.1:4173";
const states = ["idle","thinks","acts","speaks","waits","success","setback","done"];
const acts = ["read","look","browse","write","run","check","delegate","plan","ask_human","tool"];
const V = "&rec=1&layout=vertical&motion=0";
const jobs = [];
for (const s of states) jobs.push([`v-state-${s}`, `/?preview=${s}${V}`, 1080,1920]);
for (const a of acts) jobs.push([`v-act-${a}`, `/?preview=acts&action=${a}${V}`, 1080,1920]);
jobs.push(["v-team-helper","/?preview=acts&action=write&helpers=2&focus=helper"+V,1080,1920]);
jobs.push(["v-level0-write","/?preview=acts&action=write&level=0"+V,1080,1920]);
jobs.push(["v-level2-write","/?preview=acts&action=write&level=2"+V,1080,1920]);
jobs.push(["w-act-browse","/?preview=acts&action=browse&rec=1&layout=wide&motion=0",1920,1080]);
jobs.push(["w-state-waits","/?preview=waits&rec=1&layout=wide&motion=0",1920,1080]);
jobs.push(["w-state-done","/?preview=done&rec=1&layout=wide&motion=0",1920,1080]);
const b = await chromium.launch({executablePath: process.env.CHROME});
const res = [];
const scan = () => {
  const st = document.querySelector(".stage"), sc = document.querySelector(".screen");
  const caps = [...document.querySelectorAll(".caption")];
  const vis = [...document.querySelectorAll(".caption .cap")].filter(e => e.textContent.trim() && getComputedStyle(e).visibility!=="hidden" && getComputedStyle(e.parentElement).visibility!=="hidden" && e.getBoundingClientRect().height>0);
  const c = document.querySelector(".caption");
  const fs = parseFloat(getComputedStyle(c).fontSize);
  const sh = st.getBoundingClientRect().height, sch = sc.getBoundingClientRect().height;
  const txt = st.textContent;
  const bad = [...txt.matchAll(/[\/\\]|\.(js|ts|json|py|sh|md)\b|\$ |\(\)|=>|\{|\}|;/g)].map(m=>m[0]);
  return { captionElems: caps.length, visibleCaps: vis.length, capText: vis.map(e=>e.textContent), fontPx: fs, stageH: sh, screenH: sch, ratio: fs/sh, ratioScreen: fs/sch, fonts: getComputedStyle(c).fontFamily, bad, text: txt, vh: innerHeight };
};
for (const [name,url,w,h] of jobs) {
  const p = await b.newPage({ viewport: { width:w, height:h } });
  const errs=[]; p.on("console", m=>{ if(m.type()==="error") errs.push(m.text()); }); p.on("pageerror", e=>errs.push(String(e)));
  await p.goto(B+url); await p.waitForSelector(".stage[data-ready='1']",{timeout:8000}).catch(()=>{});
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT+name+".png" });
  const r = await p.evaluate(scan); r.name=name; r.errs=errs; res.push(r);
  if (["v-state-success","v-state-done","v-state-setback","v-state-idle","v-state-thinks","v-state-speaks","v-state-waits"].includes(name)) {
    await p.addStyleTag({content:"html{filter:grayscale(1)}"});
    await p.screenshot({ path: OUT+"g-"+name.replace("v-state-","")+".png" });
  }
  await p.close();
}
await b.close();
console.log(JSON.stringify(res.map(r=>({n:r.name,caps:r.captionElems,vis:r.visibleCaps,cap:r.capText,fs:r.fontPx.toFixed(1),sh:r.stageH,ratio:+r.ratio.toFixed(4),bad:r.bad,errs:r.errs})),null,0).replace(/\},/g,"},\n"));
