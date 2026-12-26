import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Load only our own UI modules. Repository fixtures are plain data.
const studio = { state: {level:"Intermediate"} };
for (const name of ["practice", "learning"]) {
  const src = new URL("../../backend/app/static/" + name + ".js", import.meta.url);
  runInNewContext(readFileSync(src,"utf8"), studio);
}
const paths = ["main.py","frontend/App.tsx","auth.ts","db/store.py","routes_chat.py","ingester.py"];
const index = {
  files:paths.map(path => ({path,lines:4,language:"Python"})),
  symbols:paths.map(path => ({path,name:"example",start:1,end:3,kind:"function"})),
  edges:[{path:"main.py",kind:"import",name:"db",target:"db/store.py",start:1}]
};
const path = studio.itinerary(index,{experience:"Workspace",languages:"Python"});
assert.equal(path[0].topic,"Program entry");
assert.equal(path[0].dependency.target,"db/store.py");
assert.equal(new Set(path.map(l => l.topic)).size, 6);
assert.ok(path.every(l => l.objective && l.required && paths.includes(l.path)));
assert.equal(studio.itinerary({...index,files:[]},{}).length,0);
const second = {path:"frontend/Desk.tsx",language:"TypeScript",lines:30};
const expanded = studio.itinerary({...index, files:[...index.files,second],
  symbols:[...index.symbols,{...index.symbols[1],path:second.path}]},{experience:"Intermediate"});
assert.equal(expanded.filter(l => l.topic === "Interface composition").length,2);
console.log("Concept grouping and exact source links passed");
