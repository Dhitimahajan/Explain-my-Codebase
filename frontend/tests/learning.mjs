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

const first = {...path[0],start:2};
const easy = studio.exercises(first,index,"Beginner");
const hard = studio.exercises(first,index,"Advanced");
assert.equal(easy[0].options.length,2);
assert.equal(hard[0].options,undefined);
assert.equal(easy[0].id,hard[0].id);
assert.ok(hard.at(-1).accepts("return 4 * x"));
assert.ok(!hard.at(-1).accepts("return x * 4; run()"));
assert.equal(easy.at(-1).id,studio.exercises({...first,path:"other.py"},index).at(-1).id);
console.log("Difficulty, retry identity and non-executing coding checks passed");

const turn = {source:{path:"main.py"},name:"start",evidence:"service.py",level:"Advanced",round:1};
assert.equal(studio.assessInterview({...turn,answer:"restart"}).criteria.filter(c=>c[1]).length,0);
assert.ok(studio.assessInterview({...turn,answer:"start calls service.py. Verify with tests."}).criteria.every(c=>c[1]));
console.log("Interview source terms and revision criteria passed");

const attempt = (question,days=0) => ({question,correct:true,at:days*86400000,difficulty:"Intermediate",hints:0});
const one = attempt("A");
const several = [one,attempt("B"),attempt("C"),attempt("D")];
const spaced = [...several.slice(0,3),attempt("D",2)];
assert.equal(studio.proficiency([one,one,one,one]).status,"Insufficient evidence");
assert.equal(studio.proficiency([...spaced.map(a=>({...a,hints:1})),{correct:true}]).independent,0);
assert.equal(studio.proficiency(several).status,"Proficient");
assert.equal(studio.proficiency(spaced.map(a=>({...a,difficulty:"Beginner"}))).status,"Proficient");
assert.equal(studio.proficiency(spaced).status,"Mastery");
assert.equal(studio.proficiency([...spaced,{...attempt("E"),correct:false},{...attempt("F"),correct:false}]).status,"Developing");
console.log("Retry, hint, legacy, difficulty, accuracy and spaced mastery rules passed");
