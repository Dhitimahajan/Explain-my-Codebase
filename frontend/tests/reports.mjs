import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const report=vm.runInNewContext(readFileSync("backend/app/static/reports.js","utf8")+";studioReport");
const data={git:{repository:"a/b",sha:"a".repeat(40)},architecture:{index:{revision:"filtered",limits:["files"],
  files:[{path:"a #.py",language:"Python",category:"API"}],symbols:[],
  edges:[{path:"a #.py",start:2,kind:"call",target:null,name:"missing",confidence:"unresolved"}]}},secret:"exclude"};
const study={revision:"filtered",entries:[{path:"a #.py",text:"private note",start:1,end:4}],attempts:[],completed:[],review:[]};
for(const title of ["Overview","Architecture","Dependency diagram","Dependency summary","Onboarding"]) {
  const text=report(data,title,study);
  assert(text.includes(data.git.sha)&&text.includes("a%20%23.py#L")&&text.includes("Limits reached: files"));
  assert(!text.includes("private note")&&!text.includes("exclude"));
}
assert(report(data,"Private learning",study).includes("private note"));
assert.throws(()=>report(data,"Private learning",{...study,revision:"other"}));
console.log("Export revision, coverage, source links and private fields passed");
