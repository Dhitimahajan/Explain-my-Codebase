// Revision desk. All provider strings and source excerpts are plain text.
const revisionDesk = (() => {
  function el(parent, tag, text="", cls="") {
    const item = document.createElement(tag);
    item.className = cls;
    item.textContent = text;
    parent.append(item);
    return item;
  }
  function button(parent, text, action) {
    const b = el(parent,"button",text);
    b.type = "button";
    b.onclick = action;
    return b;
  }
  function input(parent, label, value="") {
    const field = el(parent,"input");
    field.placeholder = label;
    field.setAttribute("aria-label",label);
    field.value = value;
    return field;
  }
  const dialog = el(document.body,"dialog","","revisionDesk");
  dialog.setAttribute("aria-label","Repository review");
  const head = el(dialog,"div","","reviewRow");
  el(head,"h2","Repository review");
  el(head,"span","follow the changes.","reviewNote");
  button(head,"Close",()=>dialog.close());
  const bar = el(dialog,"nav","","reviewRow");
  const content = el(dialog,"section");
  let active, request, pending;
  function page(title) {
    request?.abort();
    content.replaceChildren();
    el(content,"h3",title);
  }
  async function load(path, target, show) {
    request?.abort();
    const running = request = new AbortController();
    target.replaceChildren();
    const status = el(target,"p","Reading GitHub…");
    status.role = "status";
    try {
      const response = await analyzerFetch("/api/repo/"+path,{signal:running.signal});
      const data = await response.json();
      if (running.signal.aborted) return;
      if (!response.ok) throw Error(data.detail || "Request unavailable");
      target.replaceChildren();
      show(data);
    } catch (error) {
      if (!running.signal.aborted) {
        target.replaceChildren();
        el(target,"p",error.message).role = "alert";
        button(target,"Retry",()=>load(path,target,show));
      }
    }
  }
  function analyze(repo,ref) {
    dialog.close();
    pending=null;
    return analyzeRepository({repo_url:repo,git_ref:ref});
  }
  function revisions() {
    page("Choose a revision");
    const git = active?.git;
    if (git) el(content,"code",git.repository+" · "+git.ref+" · "+git.sha);
    el(content,"p","Select a branch, tag or commit to analyze its exact source. Lists show up to 30 results.");
    const row = el(content,"div","","reviewRow");
    const repo = input(row,"Owner/repository",git?.repository || active?.source_url || elements.heroRepoInput.value);
    const ref = input(row,"Branch, tag or SHA",git?.ref || "HEAD");
    button(row,"Analyze revision",()=>analyze(repo.value.trim(),ref.value.trim())).className="reviewPrimary";
    const choices = el(content,"div","","reviewRow");
    const account = input(choices,"Public GitHub account");
    const list = el(content,"div");
    button(choices,"Discover",()=>load("github/discover?account="+encodeURIComponent(account.value.trim()),list,rows=>{
      if (!rows.length) el(list,"p","No visible repositories.");
      for (const item of rows) button(list,item.repo,()=>{
        repo.value=item.repo;
        ref.value=item.branch;
        list.replaceChildren();
        ref.focus();
      });
    }));
    for (const kind of ["branches","tags","commits","pulls"]) {
      button(choices,kind==="pulls"?"Pull requests":kind[0].toUpperCase()+kind.slice(1),()=>{
        const name = repo.value.trim();
        load("github/refs?"+new URLSearchParams({repo:name,kind}),list,rows=>{
          if (!rows.length) el(list,"p","No "+kind+" found.");
          for (const item of rows) {
            const line=el(list,"div","","reviewLine");
            button(line,item.name+" · "+item.sha.slice(0,10),()=>analyze(name,item.sha));
            if(item.author) el(line,"small",item.author+" · "+item.date);
            if(item.parent) button(line,kind==="pulls"?"Review PR":"Review commit",()=>{
              analyze(name,item.sha);
              pending=item;
            });
          }
        });
      });
    }
  }
  function source(path,start=1,end=start) {
    dialog.close();
    openFileInViewer(path,start,end);
  }
  function comparison(item=null) {
    page("Compare revisions");
    if (!active?.git) {
      el(content,"p","The current source has no Git commit attached. Analyze a revision first to pin the after side.");
      button(content,"Choose revision",revisions);
      return;
    }
    el(content,"code","After · "+active.git.repository+" · "+active.git.sha);
    const row = el(content,"div","","reviewRow");
    if(item) el(content,"p",item.name+" · "+item.author+" · Direct base-to-head comparison. Merge commits use the first parent.");
    const ref = input(row,"Before · branch, tag or SHA",item?.parent || "");
    const result = el(content,"div");
    const compareButton=button(row,"Compare",()=>load(active.repo_id+"/compare?ref="+encodeURIComponent(ref.value.trim()),result,data=>{
      el(result,"code","Before · "+data.base.sha);
      el(result,"p","Indexed files only. Additions and deletions describe observed snapshots. Renames are unique identical-text candidates. Diffs are bounded previews. Limits · "+
        [...new Set([...data.base_limits,...data.head_limits])].join(", ").concat(data.base_limits.length+data.head_limits.length?"":"standard scan filters"));
      el(result,"h3",data.files.length+" changed files · "+data.added.length+" new links · "+data.removed.length+" removed");
      const split=el(result,"div","","reviewSplit");
      const files=el(split,"div");
      const detail=el(split,"div");
      function inspect(file) {
        detail.replaceChildren();
        el(detail,"strong",file.status+" · "+[...new Set([file.before,file.after].filter(Boolean))].join(" → "));
        if(file.symbols.length) el(detail,"p","Changed declarations · "+file.symbols.join(", "));
        const path=file.after || file.before;
        const consumers=active.architecture.index.edges.filter(e=>e.target===path && e.path!==path);
        const modules=[...new Set(consumers.map(e=>e.path))];
        el(detail,"p",file.status==="deleted" || file.status==="renamed" ?
          "Check existing imports of "+file.before+" for stale paths. A missing index entry alone cannot establish removal." :
          "Check callers for changed inputs and return values. Verify both success and error paths.");
        if(modules.length) el(detail,"p","Possible consumers · "+modules.slice(0,8).join(", "));
        const tests=modules.filter(p=>/test|spec/i.test(p));
        el(detail,"p",tests.length?"Review linked tests · "+tests.slice(0,5).join(", "):
          "No direct test link identified. Add a regression case for the affected behavior.");
        if(file.after) {
          button(detail,"Open after in Explorer",()=>source(file.after));
          button(detail,"Architecture",()=>{dialog.close();navigateStudio(6);lab.locate(file.after);});
          button(detail,"Ask about source",()=>ask(file.after,"Explain the current implementation in "+file.after));
        }
        const links=el(detail,"div","","reviewGraph");
        for(const [kind,side] of [["added","after"],["removed","before"]]) {
          const edges=data[kind].filter(([a,,b])=>a===file[side] || b===file[side]);
          for(const [a,k,b] of edges.slice(0,40)) {
            const edge=el(links,"div","","reviewLine");
            el(edge,"small",kind+" · "+k);
            for(const path of [a,b]) {
              if(path===b) el(edge,"span"," → ");
              const match=data.files.find(f=>f[side]===path);
              if(match) button(edge,path,()=>inspect(match));
              else if(side==="after") button(edge,path,()=>source(path));
              else el(edge,"code",path);
            }
          }
          if(edges.length>40) el(links,"small","First 40 "+kind+" links shown.");
        }
        el(detail,"pre",file.patch || (file.status==="renamed"?"Indexed content unchanged.":"No preview within the diff budget."));
      }
      for(const file of data.files) button(files,file.status+" · "+(file.after||file.before),()=>inspect(file));
      if(data.files.length) inspect(data.files[0]);
    }));
    compareButton.className="reviewPrimary";
    if(item) compareButton.click();
  }
  function ask(path,question,start=1,end=10) {
    const file=active.architecture.index.files.find(f=>f.path===path);
    if(!file?.lines) return;
    dialog.close();
    state.selection={path,start,end:Math.min(file.lines,start+79,end),revision:active.architecture.index.revision};
    navigateStudio(8);
    elements.chatInput.value=question;
    elements.chatInput.focus();
  }
  function show() {
    revisions();
    dialog.showModal();
  }
  dialog.onclose=()=>request?.abort();
  button(bar,"Revisions",revisions);
  button(bar,"Compare revisions",()=>comparison());
  const launch=button(elements.repoStatsBar,"Review changes",show);
  launch.className="reviewLaunch";
  if (embedded) button(document.querySelector(".surveySamples"),"Browse revisions",show).className="reviewLaunch";
  return {set(data) {
    active=data;
    if (pending && pending.sha===data.git?.sha) {
      comparison(pending);
      dialog.showModal();
    }
    pending=null;
    launch.hidden=false;
    launch.textContent=data.git ? "Review · "+data.git.sha.slice(0,8) : "Review changes";
  }};
})();
