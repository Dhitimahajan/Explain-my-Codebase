import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const impact=vm.runInNewContext(readFileSync("backend/app/static/impact.js","utf8")+";changeImpact");
const files=["api","service","db","test_api"].map(x=>({path:x+".py"}));
const symbols=files.map((f,i)=>({...f,name:["route","load","read","test_route"][i],start:2,end:6}));
symbols[0].routes=["GET /items"];
const edge=(i,j)=>({path:files[i].path,target:files[j].path,start:4,kind:"call",confidence:"inferred",
  caller:symbols[i].name,symbol:symbols[j].name,definition:2});
const edges=[edge(0,1),edge(1,2),edge(2,0),edge(3,0),
  {...edge(0,2),definition:9,symbol:"other"},{...edge(2,0),target:null,confidence:"unresolved"},
  {...edge(0,2),kind:"import",confidence:"static"}];
const index={files,symbols,edges};
const result=impact(index,symbols[2],5);
assert.equal(result.callers.length,4);
assert.equal(result.callers[0].site.path,"service.py");
assert.equal(result.callers[1].distance,2);
assert.equal(result.unresolved.length,1);
assert.equal(result.tests[0],"test_api.py");
assert.equal(result.boundaries[0].routes[0],"GET /items");
assert.equal(impact(index,symbols[2],1).callers.length,1);
assert.equal(impact(index,files[2],1,"import").callers.length,1);
assert.equal(impact(index,symbols[2],1,"import").callers.length,0);
assert.equal(impact(index,files[2],5).callers.length,6);
console.log("Impact depth, filters, cycle, routes, symbol identity and unresolved references passed");
