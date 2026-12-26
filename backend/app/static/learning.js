// History before Phase 5.1 has no trustworthy hint or difficulty metadata.
function proficiency(attempts) {
  const unique = new Map();
  for (const a of attempts) {
    if (a.question && a.difficulty && Number.isInteger(a.hints) && !unique.has(a.question))
      unique.set(a.question,a);
  }
  const trials = [...unique.values()];
  const solo = trials.filter(a => a.hints === 0);
  const solved = solo.filter(a => a.correct);
  const days = new Set(solved.map(a => new Date(a.at).toDateString())).size;
  const challenging = solved.filter(a => a.difficulty !== "Beginner").length;
  const accuracy = solo.length ? solved.length / solo.length : 0;
  const demonstrated = solved.length >= 2 && accuracy >= 0.7;
  const mastered = solved.length >= 4 && accuracy >= 0.8 && challenging >= 2 && days >= 2;
  const status = mastered ? "Mastery" : demonstrated ? "Proficient" :
    solo.length < 2 ? "Insufficient evidence" : "Developing";
  return {status, accuracy, days, challenging, correct:solved.length,
    independent:solo.length, guided:trials.length-solo.length, excluded:attempts.length-trials.length};
}

// A future assessor can consume the same turn with its pinned source reference.
// Local practice makes no network requests and keeps the transcript in this view.
function assessInterview({answer, level, round, source, name, evidence}) {
  const lower = answer.toLowerCase();
  const tokens = lower.split(/[^\p{L}\p{N}_$]+/u);
  const includes = word => /^[\w$]+$/.test(word)
    ? tokens.includes(word.toLowerCase()) : lower.includes(word.toLowerCase());
  const criteria = [
    [source.path + " or " + name, includes(source.path) || includes(name),
      "Name the declaration and point to its source line."],
    ["reasoning about purpose or impact", /\b(because|so that|allows|purpose|responsible|depends|handles|returns|calls|break|imports)\b/.test(lower),
      "Explain why the relationship matters to a caller."],
  ];
  if (level !== "Beginner" || round)
    criteria.push([evidence, includes(evidence), "Compare your answer with the indexed reference to " + evidence + "."]);
  if (level === "Advanced" || round)
    criteria.push(["a verification step", /\b(test|trace|measure|check|assert|verify|simulate)\w*\b/.test(lower),
      "Describe a test input and the result you would check."]);
  return {method:"Local keyword checklist", criteria};
}

// Group indexed evidence for study, without claiming these are runtime boundaries.
const concepts = [
  ["Program entry", /(^|\/)(main|run|__main__|server)\.(py|go|rs|java|js|ts)$/i,
    "Imports and function calls", "Separate declarations from code that might run at startup."],
  ["Identity & access", /(^|[\/_.-])(auth|oauth|login|session|permissions?|identity|password)/i,
    "Requests and credentials", "Locate identity checks and distinguish sign-in from permission checks."],
  ["Data persistence", /(^|[\/_.-])(db|store|sqlite|storage|persist|database|schema|migrations?)([\/_.-]|$)/i,
    "Records and keys", "Find where state is read or saved. Check how records are identified."],
  ["Repository intelligence", /(^|[\/_.-])(ingester|intelligence|evidence|chunker|grounding|vector_store|retrieval)/i,
    "Collections and indexing", "Follow a transformation from source text to searchable evidence."],
  ["API boundaries", /(^|[\/_.-])(api|routes?|controllers?|endpoints?|http|client)([\/_.-]|$)/i,
    "Parameters and return values", "Trace one input across a boundary and identify the expected result."],
  ["Interface composition", /(^|\/)(frontend|web|components?|views?|pages?)(\/|$)|\.(tsx|jsx|vue|svelte)$/i,
    "Events and state", "Identify a view or event handler and follow its dependencies."],
  ["Verification", /(^|[\/_.-])(tests?|spec|fixtures?)([\/_.-]|$)/i,
    "Inputs and assertions", "Find the behavior a check describes. A test file alone cannot establish that it passes."],
  ["Public interfaces", /(^|\/)(index|__init__)\./i,
    "Imports and exports", "Compare local definitions with the names exposed to other files."],
];
function classify(file, sites) {
  return concepts.find(([, pattern]) => pattern.test(file.path)) ||
    (sites.some(e => e.target)
      ? ["Module dependencies", null, "Imports and names", "Trace how one module references another."]
      : ["Source structure", null, "Language syntax", "Identify declarations and the boundaries of their scope."]);
}
// The learning journey uses the same immutable source locations as Explorer.
function itinerary(index, prefs) {
  const known = new Set((prefs.languages || "").toLowerCase().split(/[,;\s]+/));
  const level = prefs.experience === "Workspace" ? state.level : prefs.experience;
  const count = level === "Advanced" ? 10 : level === "Beginner" ? 5 : 7;
  const entry = /(^|\/)(main|index|app|server|run|__main__)\.[^.]+$/i;
  const weights = new Map();
  for (const edge of index.edges) {
    if (edge.target) weights.set(edge.path, (weights.get(edge.path) || 0) + 1);
  }
  const goals = (prefs.goals || "").toLowerCase().split(/\W+/).filter(t => t.length > 3);
  const score = file => (entry.test(file.path) ? 100 : 0)
    + Math.min(20, weights.get(file.path) || 0)
    + (goals.some(t => file.path.toLowerCase().includes(t)) ? 30 : 0)
    - (/test|fixture/i.test(file.path) ? 25 : 0);
  const candidates = index.files.filter(f => f.lines && !/^(license|copying)/i.test(f.path.split("/").pop()));
  const code = candidates.filter(f => weights.has(f.path) || index.symbols.some(s => s.path === f.path));
  const files = (code.length ? code : candidates).sort((a,b) => score(b)-score(a));
  const grouped = new Map();
  const edges = new Map();
  for (const edge of index.edges) {
    if (!edges.has(edge.path)) edges.set(edge.path, []);
    edges.get(edge.path).push(edge);
  }
  for (const file of files) {
    const topic = classify(file, edges.get(file.path) || [])[0];
    if (!grouped.has(topic)) grouped.set(topic, []);
    grouped.get(topic).push(file);
  }
  // Cover each available concept before assigning further readings.
  const groups = [...grouped.values()].slice(0,count);
  const ordered = groups.flatMap(group => group.slice(0, Math.max(2, Math.min(4, Math.ceil(count / groups.length)))));
  return ordered.map(file => {
    const path = file.path;
    const sites = edges.get(path) || [];
    const [topic, , required, objective] = classify(file,sites);
    const call = sites.find(e => e.kind === "call" && e.caller);
    const symbol = index.symbols.find(s => s.path === path && s.name === call?.caller)
      || index.symbols.find(s => s.path === path);
    const dependency = sites.find(e => e.target && e.target !== path);
    const framework = sites.find(e => e.kind === "import" && /react|vue|fastapi|flask|django|express|click|svelte|angular/i.test(e.name));
    const prerequisite = known.has(file.language.toLowerCase()) ? "Review imports and scope" : "Read " + file.language + " syntax first";
    return {topic, required, objective, path, file, symbol, call, dependency, framework, prerequisite, level,
      entry:entry.test(path), start:symbol?.start || 1, end:symbol?.end || Math.min(12,file.lines)};
  });
}

function mountLearning(index) {
  const root = document.createElement("section");
  root.className = "learning";
  root.setAttribute("aria-label", "Repository journey");
  document.querySelector("#workspaceView").append(root);
  const url = "/api/chat/" + state.repoId + "/study";
  let tab = "Tour";
  let study, lessons, selected = 0, loading = false, saving = false;
  function node(parent, tag, label, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = label;
    parent.append(el);
    return el;
  }
  function button(parent, label, click, cls) {
    const b = node(parent,"button",label,cls);
    b.onclick = click;
    return b;
  }
  async function save(patch) {
    if (saving) return false;
    saving = true;
    try {
      const response = await analyzerFetch(url, {method:"POST",body:JSON.stringify({...study,...patch})});
      if (response.status === 409) {
        showToast("Progress changed in another tab. Reopen Learning Lab.", "error");
        return false;
      }
      if (!response.ok) throw Error();
      study = await response.json();
      announce();
      return true;
    } catch {
      showToast("Learning progress could not be saved. Retry this action.", "error");
      return false;
    } finally {
      saving = false;
    }
  }
  async function open() {
    if (loading || saving) return;
    loading = true;
    try {
      if (!study) root.textContent = "Mapping your reading path…";
      const [profile, response] = await Promise.all([analyzerFetch("/api/chat/preferences"), analyzerFetch(url)]);
      if (!response.ok || !profile.ok) throw Error();
      const prefs = await profile.json();
      study = await response.json();
      announce();
      const prior = lessons?.[selected]?.path;
      lessons = itinerary(index, prefs.enabled ? prefs : {experience:"Workspace"});
      selected = Math.max(0, lessons.findIndex(l => prior ? l.path === prior : !study.completed.includes(l.path)));
      render();
    } catch {
      root.textContent = "Your learning path is unavailable. ";
      button(root,"Retry",open);
    } finally {
      loading = false;
    }
  }
  function render() {
    root.replaceChildren();
    if (!lessons.length) {
      root.textContent = "No readable source was indexed. Analyze a repository with source files to start.";
      return;
    }
    const current = lessons[selected];
    const header = node(root,"div","","journeyBar");
    const done = lessons.filter(l => study.completed.includes(l.path)).length;
    node(header,"strong",done + " / " + lessons.length + " studied");
    const meter = node(header,"progress","");
    meter.max = lessons.length;
    meter.value = done;
    meter.setAttribute("aria-label","Modules studied");
    if (index.limits?.length) node(header,"small","Partial snapshot");
    for (const label of ["Tour","Practice","Interview","Journal","Mastery"]) {
      button(header,label,() => {
        tab = label;
        render();
        root.querySelector("article h2").focus();
      }).setAttribute("aria-pressed", String(tab === label));
    }
    const spread = node(root,"div","","spread");
    const rail = node(spread,"nav","","studyRail");
    rail.setAttribute("aria-label","Reading order");
    node(rail,"h2","Learning path");
    const topics = [...new Set(lessons.map(l => l.topic))];
    const compact = node(rail,"select","","modulePicker");
    compact.setAttribute("aria-label","Learning path");
    compact.onchange = () => goLesson(Number(compact.value));
    topics.forEach((topic,i) => {
      const readings = lessons.filter(l => l.topic === topic);
      const count = readings.filter(l => study.completed.includes(l.path)).length;
      const next = readings.find(l => !study.completed.includes(l.path)) || readings[0];
      const target = lessons.indexOf(next);
      const option = node(compact,"option",(i+1) + ". " + topic + " (" + count + "/" + readings.length + ")");
      option.value = target;
      option.selected = topic === current.topic;
      const select = button(rail,"",() => goLesson(target));
      select.setAttribute("aria-current",topic === current.topic ? "step" : "false");
      node(select,"span",count === readings.length ? "✓" : String(i+1).padStart(2,"0"));
      const title = node(select,"strong",topic);
      node(title,"small",count + " of " + readings.length + " studied" +
        (readings.some(l => study.review.includes(l.path)) ? " · revisit" : ""));
    });
    const page = node(spread,"article","");
    node(page,"small","Module " + (topics.indexOf(current.topic)+1) + " / " + topics.length + "   ·   " + current.file.language);
    node(page,"h2",current.topic).tabIndex = -1;
    node(page,"code",current.path + " · L" + current.start + "–" + current.end);
    if (tab === "Practice") practice(page,current);
    else if (tab === "Interview") interview(page,current);
    else if (tab === "Journal") journal(page,current);
    else if (tab === "Mastery") mastery(page);
    else tour(page,current);
  }
  function announce() {
    if (root.isConnected) parent.postMessage({
      kind:"study", modules:study.completed.length, attempts:study.attempts.length,
      correct:study.attempts.filter(a => a.correct).length
    },new URL(document.URL).origin);
  }
  async function record(entry) {
    if (!study || study.entries.length >= 100) {
      showToast("Open your journal and check the 100 entry limit.", "error");
      return false;
    }
    return save({entries:[{...entry, at:Date.now()}, ...study.entries]});
  }
  async function clip(data) {
    const ref = data.citations[0];
    if (!ref || saving || loading) return;
    try {
      const response = await analyzerFetch(url);
      if (!response.ok) throw Error();
      study = await response.json();
      if (data.answer.length > 8000) return showToast("Save a shorter excerpt as a note.", "error");
      if (await record({path:ref.file_path,start:ref.start_line,end:ref.end_line,
        kind:"Explanation", text:data.answer})) showToast("Saved to Learning Lab journal");
    } catch {
      showToast("Could not load journal. Try again.", "error");
    }
  }
  function journal(page,l) {
    const editor = node(page,"div","","exercise");
    const field = node(editor,"label","Concept or personal note");
    const input = node(field,"textarea","");
    input.maxLength = 8000;
    input.placeholder = "What clicked? What should you revisit?";
    const row = node(editor,"div","","studyActions");
    for (const kind of ["Note","Bookmark"]) {
      button(row,kind === "Note" ? "Save note" : "Bookmark source",async () => {
        const text = input.value.trim() || (kind === "Bookmark" ? l.symbol?.name || l.path : "");
        if (!text) { input.focus(); return; }
        if (await record({path:l.path,start:l.start,end:l.end,kind,text})) render();
      });
    }
    node(page,"h3","Snapshot journal · " + study.entries.length + " / 100");
    if (!study.entries.length) node(page,"p","Save a concept here or keep an explanation from Copilot.");
    study.entries.forEach((entry,i) => {
      const item = node(page,"section","","journalEntry");
      node(item,"small",entry.kind + " · " + new Date(entry.at).toLocaleDateString());
      node(item,"p",entry.text);
      button(item,entry.path + " · L" + entry.start + "–" + entry.end,() =>
        openFileInViewer(entry.path,entry.start,entry.end));
      const remove = button(item,"Delete",async () => {
        if (remove.textContent === "Delete") remove.textContent = "Confirm deletion";
        else if (await save({entries:study.entries.filter((_,n) => n !== i)})) render();
      });
    });
  }
  function mastery(page) {
    node(page,"h3","Topic mastery");
    const topics = new Map();
    for (const a of study.attempts) {
      if (!topics.has(a.topic)) topics.set(a.topic,[]);
      topics.get(a.topic).push(a);
    }
    const metrics = node(page,"div","","studyMetrics");
    const practiced = new Set([...study.completed,...study.review,...study.attempts.map(a => a.path),
      ...study.entries.map(e => e.path)]);
    const explored = new Set(lessons.filter(l => practiced.has(l.path)).map(l => l.topic));
    const levels = [...topics.values()].map(items => proficiency(items).status);
    for (const [amount,label] of [
      [explored.size,"Modules explored"],[study.completed.length,"Lessons self-rated understood"],
      [levels.filter(s => s === "Proficient").length,"Proficient skills"],
      [levels.filter(s => s === "Mastery").length,"Mastered skills"]
    ]) {
      const stat = node(metrics,"div","");
      node(stat,"strong",String(amount));
      node(stat,"small",label);
    }
    const guide = node(page,"details","","scoreGuide");
    node(guide,"summary","How progress is measured");
    node(guide,"p","Exploration includes saved activity in this path. Reading checkmarks and weekly focus hours never increase skill ratings. The dashboard counts all recorded first answers, including guided work.");
    node(guide,"p","Each skill uses distinct questions from the last 200 records. Guided, repeated and older unclassified answers are excluded. Proficiency requires at least 2 independent correct answers and 70% accuracy. Mastery requires 4 correct at 80% or better across 2 days, including 2 intermediate or advanced answers.");
    if (!topics.size) node(page,"p","Insufficient evidence. Start Practice and answer different questions to establish a baseline.");
    const revise = new Set(study.review);
    for (const [topic,items] of topics) {
      const result = proficiency(items);
      const line = node(page,"div","","topic");
      node(line,"strong",topic);
      const meter = node(line,"progress","");
      meter.setAttribute("aria-label",topic + " independent accuracy");
      meter.max = 1;
      meter.value = result.accuracy;
      node(line,"span",result.status);
      node(line,"small",result.correct + " / " + result.independent + " independent · " +
        result.guided + " guided · " + result.challenging + " harder solves · " + result.days + " successful days" +
        (result.excluded ? " · " + result.excluded + " unclassified or repeated" : ""));
      const missed = items.filter(a => !a.correct).at(-1);
      if (missed && result.status !== "Mastery") {
        revise.add(missed.path);
        node(line,"small","Revise " + topic + " in " + missed.path + " before trying a new example.","revisionTip");
      } else if (result.status !== "Mastery") {
        node(line,"small",result.independent < 2 ? "Try another distinct question without hints." :
          result.challenging < 2 ? "Try a new intermediate or advanced task." : "Revisit on another day with a new example.","revisionTip");
      }
    }
    for (const path of revise) button(page,"Review " + path,() => {
      const i = lessons.findIndex(l => l.path === path);
      if (i < 0) return openFileInViewer(path,1,1);
      selected = i;
      tab = "Tour";
      render();
    });
    node(page,"h3","Recent practice");
    for (const a of study.attempts.slice(-10).reverse())
      node(page,"p",new Date(a.at).toLocaleDateString() + " · " + a.topic + " · " + a.path + (a.correct ? " · Correct" : " · Revisit"));
  }
  function interview(page,l) {
    const room = node(page,"div","","exercise interview");
    const label = node(room,"label","Interview difficulty");
    const level = node(label,"select","");
    for (const value of ["Beginner","Intermediate","Advanced"]) level.add(new Option(value,value));
    level.value = l.level || "Intermediate";
    const transcript = [];
    const task = node(room,"div","");
    function summary() {
      task.replaceChildren();
      level.disabled = false;
      const heading = node(task,"h3","Session summary · 2 of 2");
      heading.tabIndex = -1;
      node(task,"small",level.value + " · Local keyword review. Mentions do not establish technical accuracy.");
      const criteria = transcript.flatMap((turn,i) => turn.criteria.map(
        ([term,ok,tip]) => ["Q" + (i+1) + " / " + term,ok,tip]
      ));
      const strengths = new Set(criteria.filter(c => c[1]).map(c => c[0]));
      const gaps = new Set(criteria.filter(c => !c[1]).map(c => c[0]));
      const tips = new Set(criteria.filter(c => !c[1]).map(c => c[2]));
      for (const [title,items,empty] of [
        ["Strengths · mentioned",strengths,"No matching terms yet."],
        ["Gaps · missing in at least one answer",gaps,"All checklist terms appeared."],
        ["Next revision",tips,"Check the cited lines for a counterexample to your explanation."],
      ]) {
        node(task,"h4",title);
        node(task,"p",items.size ? [...items].join(" · ") : empty);
      }
      const thread = node(task,"details","");
      node(thread,"summary","Read your answers");
      for (const turn of transcript) {
        node(thread,"strong",turn.question);
        node(thread,"p",turn.answer,"learnerReply");
      }
      const actions = node(task,"div","","studyActions");
      button(actions,"New rehearsal",() => ask(0),"ink");
      button(actions,"Review lesson",() => { tab = "Tour"; goLesson(selected); });
      heading.focus();
    }
    const edge = l.dependency || l.call;
    function ask(round) {
      task.replaceChildren();
      if (!round) transcript.length = 0;
      level.disabled = !!round;
      const difficulty = Math.max(0,level.selectedIndex);
      const evidence = edge?.target || edge?.name || l.file.language;
      const name = l.symbol?.name || l.path;
      const prompts = [
        "Introduce this project to a teammate. Where would you start reading, and what declaration or file would you show?",
        "Explain the role of " + name + " in this project. Which dependency or language feature supports your explanation?",
        "Review a proposed change to " + name + ". What could break downstream and how would you test your assumption?"
      ];
      const follow = edge ? "Follow the " + edge.kind + " at L" + edge.start + ". What does it reference, and what would you verify at runtime?" :
        "What does the " + l.file.language + " source leave uncertain? Describe one test you would run.";
      node(task,"small","Question " + (round+1) + " of 2 · " + level.value + " · Local keyword review");
      if (round) {
        const previous = node(task,"details","");
        node(previous,"summary","Your first answer");
        node(previous,"p",transcript[0].answer,"learnerReply");
      }
      const question = node(task,"h3",round ? follow : prompts[difficulty],"interviewer");
      if (edge && round) node(task,"small",l.path + " · L" + edge.start + " · " + edge.confidence);
      const field = node(task,"label","Your explanation");
      const input = node(field,"textarea","");
      input.maxLength = 3000;
      input.oninput = () => output.replaceChildren();
      input.placeholder = "Refer to a source location and explain your reasoning…";
      const row = node(task,"div","","studyActions");
      const output = node(task,"output","");
      output.setAttribute("aria-live","polite");
      button(row,"Review answer",() => {
        const answer = input.value.trim().toLowerCase();
        output.replaceChildren();
        if (!answer) { output.textContent = "Write a short explanation first."; return; }
        const turn = {
          answer:input.value.trim(), question:question.textContent, level:level.value, round,
          source:{path:l.path, start:edge?.start || l.start, end:edge?.end || l.end, revision:index.revision},
          name, evidence
        };
        const result = assessInterview(turn);
        transcript[round] = {...turn, ...result};
        const {criteria} = result;
        node(output,"strong","Local checklist · mentions only");
        for (const [topic,found] of criteria)
          node(output,"p",(found ? "Mentioned · " : "Revisit · ") + topic);
        node(output,"p",edge ? "Compare your claim with " + edge.kind + " " + edge.name + " at L" + edge.start +
          " (" + edge.confidence + "). Static analysis cannot confirm runtime behavior." :
          "Check the declaration at L" + l.start + " before claiming any runtime behavior.");
        node(output,"small","Keyword matches can miss paraphrases and cannot verify an entire explanation. Your draft stays in this view.");
        button(output,round ? "Finish interview" : "Follow-up question",() => {
          if (round) return summary();
          ask(1);
          task.querySelector("textarea").focus();
        });
        output.scrollIntoView({block:"nearest"});
      },"ink");
      button(row,"Inspect evidence",() => openFileInViewer(l.path,edge?.start || l.start,edge?.end || l.end));
    }
    level.onchange = () => ask(0);
    ask(0);
  }
  function practice(page,l) {
    const level = node(page,"select","","practiceLevel");
    level.setAttribute("aria-label","Practice difficulty");
    for (const label of ["Beginner","Intermediate","Advanced"]) level.add(new Option(label,label));
    level.value = l.level || "Intermediate";
    let items = exercises(l,index,level.value);
    const session = new Map();
    level.onchange = () => {
      items = exercises(l,index,level.value);
      session.clear();
      display(0);
    };
    const meter = node(page,"progress","","questionMeter");
    meter.setAttribute("aria-label","Question position");
    const score = node(page,"p","","scoreLine");
    const task = node(page,"div","","exercise");
    function display(i) {
      task.replaceChildren();
      const item = items[i];
      meter.max = items.length;
      meter.value = i+1;
      const prior = study.attempts.find(a => a.question === item.id);
      if (prior) node(task,"small","Review only · first response saved");
      score.textContent = "Question " + (i+1) + " of " + items.length + " · " +
        [...session.values()].filter(Boolean).length + " correct / " + session.size + " attempted";
      node(task,"small",item.topic + (item.example ? " · Educational example · Python" :
        item.topic === "Architecture" ? " · Concept check" : " · Repository evidence"));
      const prompt = node(task,"h3",item.question);
      prompt.tabIndex = -1;
      const coding = item.topic === "Write code";
      if (item.code && !coding) node(task,"pre",item.code);
      const input = coding ? codeEditor(task, item.code) : node(task,item.options ? "select" : "input","");
      input.setAttribute("aria-label","Your answer");
      if (item.options) {
        input.add(new Option("Choose an answer",""));
        item.options.forEach(option => input.add(new Option(option,option)));
      } else input.maxLength = 160;
      const row = node(task,"div","","studyActions");
      const feedback = node(task,"p","");
      feedback.setAttribute("role","status");
      let hints = 0;
      const check = button(row,"Check answer",async () => {
        const value = input.value.trim();
        if (!value) { feedback.textContent = "Enter an answer first."; return; }
        const correct = item.accepts ? item.accepts(value) : value === item.correct;
        const result = {path:l.path, topic:item.topic, correct, at:Date.now(),
          question:item.id, difficulty:level.value, hints};
        check.disabled = input.disabled = true;
        if (!prior && !await save({attempts:[...study.attempts.slice(-199),result]})) {
          check.disabled = input.disabled = false;
          return;
        }
        if (!session.has(i)) session.set(i,correct);
        feedback.className = correct ? "feedback positive" : "feedback revise";
        hint.disabled = true;
        feedback.textContent = (correct ? "Correct. " : "Review this. Answer · " + item.correct + ". ") + item.explanation;
        if (!correct) {
          feedback.textContent += " Revisit " + l.topic + " or try again without changing your first score.";
          button(row,"Retry question",() => { display(i); task.querySelector("[aria-label='Your answer']").focus(); });
          button(row,"Review lesson",() => { tab = "Tour"; goLesson(selected); });
        }
        score.textContent = [...session.values()].filter(Boolean).length + " correct / " + session.size + " attempted";
        const next = button(row,i+1 < items.length ? "Next question" : "Practice again",() => {
          if (i+1 === items.length) session.clear();
          display((i+1)%items.length);
          task.querySelector("h3").focus();
        });
        next.focus();
      },"ink");
      const hint = button(row,"Hint",() => {
        feedback.textContent = "Hint " + (hints+1) + " of 2 · " + item.hints[hints++];
        hint.disabled = hints === item.hints.length;
      });
      input.onkeydown = event => { if (event.key === "Enter" && !item.options) { event.preventDefault(); check.click(); } };
    }
    display(0);
  }
  function goLesson(i) {
    selected = i;
    render();
    root.querySelector("article h2").focus();
  }
  function tour(page, l) {
    const readings = lessons.filter(item => item.topic === l.topic);
    node(page,"p","Prerequisites · " + l.required + ". " + l.prerequisite + ".", "prerequisites");
    node(page,"p",l.objective,"objective");
    const list = node(page,"div","","readings");
    node(list,"small","Source lessons · suggested by indexed paths and relationships");
    for (const reading of readings) {
      const buttonEl = button(list,reading.path,() => goLesson(lessons.indexOf(reading)));
      buttonEl.setAttribute("aria-pressed", String(l === reading));
    }
    const source = l.symbol
      ? "The index identifies " + l.symbol.name + " as a " + l.symbol.kind + " at L" + l.start +
        " (" + l.symbol.confidence + ")."
      : "Begin with the first " + l.end + " lines. No declaration was resolved here.";
    node(page,"p",source + (l.entry ? " Its filename suggests a possible entry point. Verify startup in source." : ""));
    if (l.call) node(page,"p","At L" + l.call.start + ", the index records " + l.call.caller +
      " → " + l.call.name + " (" + l.call.confidence + "). A call site shows a possible handoff, not a runtime trace.");
    if (l.framework) node(page,"p","Framework clue · inspect the import of " + l.framework.name + " at line " + l.framework.start + ".");
    if (l.dependency) node(page,"p","Follow the " + l.dependency.kind + " at line " + l.dependency.start + " to " + l.dependency.target + " (" + l.dependency.confidence + ").");
    node(page,"blockquote",l.level === "Advanced" ? "Which assumption would break if this interface changed?" :
      l.level === "Beginner" ? "Find one input. Where does it go next?" : "Which responsibilities belong here, and which are delegated?");
    const links = node(page,"div","","studyActions");
    button(links,"Read source",() => openFileInViewer(l.path,l.start,l.end),"ink");
    button(links,"Architecture",() => { navigateStudio(6); lab.locate(l.path); });
    if (l.call) button(links,"Execution flow",() => { navigateStudio(6); lab.trace(l.call); });
    button(links,"Ask about this",() => {
      state.selection = {path:l.path,start:l.start,end:l.end,revision:index.revision};
      navigateStudio(8);
      elements.chatInput.value = "Explain this selection in " + l.path;
    });
    const mark = node(page,"div","","studyActions");
    for (const [label, key] of [["Mark understood","completed"],["Revisit later","review"]]) {
      const active = study[key].includes(l.path);
      const b = button(mark,label,async () => {
        const patch = {};
        for (const field of ["completed","review"]) patch[field] = study[field].filter(path => path !== l.path);
        if (!active) patch[key].push(l.path);
        if (await save(patch)) render();
      });
      b.setAttribute("aria-pressed",String(active));
    }
    const steps = node(page,"div","","studyActions lessonSteps");
    if (selected) button(steps,"← Previous lesson",() => goLesson(selected-1));
    const next = lessons[selected+1];
    if (next) button(steps,next.topic === l.topic ? "Next lesson →" : "Next module →",() => goLesson(selected+1),"ink");
    else button(steps,"Review progress",() => { tab = "Mastery"; goLesson(selected); });
  }
  return {open, clip, dispose:() => root.remove()};
}
