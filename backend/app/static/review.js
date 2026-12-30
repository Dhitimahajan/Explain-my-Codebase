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
    dialog.scrollTop=0;
    for(const item of bar.children) item.removeAttribute("aria-pressed");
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
    if (git) el(content,"code",git.repository+" · "+(git.ref===git.sha?"":git.ref+" · ")+git.sha);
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
      const panel=el(result,"details","","reviewPaths");
      el(panel,"summary","Explore architecture changes");
      const chooser=el(panel,"div","","reviewRow");
      const lookup=input(chooser,"Filter changed paths");
      const kind=el(chooser,"select");
      kind.setAttribute("aria-label","Link status");
      for(const key of ["All","Added","Removed"]) el(kind,"option",key);
      const graph=el(panel,"div","","reviewGraph");
      const split=el(result,"div","","reviewSplit");
      function drawPaths() {
        graph.replaceChildren();
        const query=lookup.value.trim().toLowerCase();
        for(const [name,side] of [["Added","after"],["Removed","before"]]) {
          if(kind.value!=="All" && kind.value!==name) continue;
          const groups=new Map();
          for(const [from,type,to] of data[name.toLowerCase()]) {
            if(!(from+" "+to).toLowerCase().includes(query)) continue;
            if(!groups.has(from)) groups.set(from,[]);
            groups.get(from).push({type,to});
          }
          for(const [from,targets] of groups) {
            const group=el(graph,"details","","pathGroup");
            group.dataset.status=name;
            el(group,"summary",name+" · "+from+" ("+targets.length+")");
            function module(node,path) {
              const change=data.files.find(f=>f[side]===path);
              if(change) button(node,path,()=>{
                inspect(change);
                detail.tabIndex=-1;
                detail.focus();
              });
              else if(side==="after") button(node,path,()=>source(path));
              else el(node,"code",path);
            }
            function expand() {
              if(!group.open || group.children.length>1) return;
              for(const {type,to} of targets) {
                const row=el(group,"div","","pathLane");
                module(row,from);
                el(row,"span",type,"pathArrow");
                module(row,to);
              }
            }
            group.ontoggle=expand;
            if(graph.children.length===1) { group.open=true; expand(); }
          }
        }
        if(!graph.children.length) el(graph,"p","No changed relationships match this filter.");
      }
      lookup.oninput=kind.onchange=drawPaths;
      drawPaths();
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
          button(detail,"Ask about source",()=>ask(file.after,"Explain changes since "+data.base.sha+" in "+file.after));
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
  function download(title, extra) {
    const text=studioReport(active,title,extra);
    const link=el(dialog,"a");
    const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    link.href=url;
    link.download=title.toLowerCase().replaceAll(" ","-")+".txt";
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function reports() {
    page("Private downloads");
    if(!active) return el(content,"p","Analyze a repository first.");
    el(content,"p","Save a plain-text report to this device. Each file names the snapshot and its coverage. Pin a Git commit for source URLs.");
    const list=el(content,"div","","reviewRow");
    for(const title of ["Overview","Architecture","Dependency summary","Dependency diagram","Onboarding"])
      button(list,title,()=>download(title));
    el(content,"p","For an impact report, select a file or symbol under Change impact.");
    el(content,"h3","Learning notes and progress");
    el(content,"p","This separate file contains private journal text and answers on this snapshot. Keep it on a trusted device.");
    const status=el(content,"p");
    status.role="status";
    button(content,"Download my private learning report",async()=>{
      const pinned=active;
      try {
        const response=await analyzerFetch("/api/chat/"+pinned.repo_id+"/study");
        const data=await response.json();
        if(!response.ok || pinned!==active || !status.isConnected || !dialog.open) throw Error();
        download("Private learning",data);
      } catch {status.textContent="Could not verify this study record. Reopen the snapshot and try again.";}
    });
  }
  function contribute() {
    page("Prepare a contribution");
    if(!active) return el(content,"p","Analyze a repository first.");
    const index=active.architecture.index;
    const guides=index.files.filter(f=>/(^|\/)(readme|contributing|code_of_conduct)(\.|$)/i.test(f.path));
    el(content,"p",active.repo_name+" · "+index.files.length+" indexed files. Start with the project instructions. Hidden folders and unindexed files may contain additional guidance.");
    for(const f of guides) button(content,f.path,()=>source(f.path));
    if(!guides.length) el(content,"p","No contribution guide found in this snapshot. Check the repository root and .github folder.");
    el(content,"h3","01 · Get oriented");
    const languages=active.languages.slice(0,3).map(l=>l.language).join(", ");
    el(content,"p","Review "+(languages||"the source languages")+", imports and the nearest tests. Trace one function from its caller before editing.");
    button(content,"Open Learning Lab",()=>{dialog.close();navigateStudio(9);});
    if(guides.length) button(content,"Ask about the guide",()=>ask(guides[0].path,"Explain the contribution guidance in "+guides[0].path,1,60));
    el(content,"h3","02 · Find a starting point");
    el(content,"p","GitHub · up to 30 current open items labeled good first issue. Issues can change independently of the pinned revision.");
    const target=el(content,"div");
    button(target,"Load beginner issues",()=>load(active.repo_id+"/issues",target,items=>{
      if(!items.length) el(target,"p","No matching open issues in these results.");
      for(const issue of items) {
        const line=el(target,"div","","reviewLine");
        el(line,"strong","#"+issue.number+" · "+issue.title);
        button(line,"Copy issue link",()=>{
          const url=input(line,"Issue URL",issue.url);
          url.select();
          if(!document.execCommand("copy")) url.focus();
        });
        if(issue.paths.length) el(line,"small","Paths mentioned in the issue · verify relevance");
        for(const path of issue.paths) button(line,path,()=>source(path));
      }
    }));
    el(content,"h3","03 · Propose a focused change");
    el(content,"p","Check the discussion and confirm scope with maintainers. Fork if needed, create a topic branch from the requested base and reproduce the behavior. Review the project’s test instructions in a trusted environment. Add a regression test, inspect your diff for secrets and draft a PR linking the issue, evidence and limitations. Nothing is submitted here.");
  }
  function health() {
    page("Code health");
    if(!active) return el(content,"p","Analyze a repository first.");
    el(content,"p","Inspection prompts from indexed source. Python supports branch and duplicate-body checks. No runtime tests were run. Limits · "+(active.architecture.index.limits.join(", ")||"standard scan filters"));
    const list=el(content,"div");
    load(active.repo_id+"/health",list,notes=>{
      if(!notes.length) el(list,"p","No findings within these checks.");
      for(const kind of new Set(notes.map(n=>n.kind))) {
        const group=el(list,"details");
        const matches=notes.filter(n=>n.kind===kind);
        group.open=list.children.length===1;
        el(group,"summary",kind+" · "+matches.length);
        group.ontoggle=()=>{
          if(!group.open || group.children.length>1) return;
          for(const n of matches.slice(0,100)) {
            const row=el(group,"div","","reviewLine");
            button(row,n.path+":"+n.line,()=>source(n.path,n.line));
            el(row,"span",n.detail);
            el(row,"small",n.check);
            button(row,"Ask about evidence",()=>ask(n.path,"Explain this health observation: "+kind,n.line,n.line+8));
          }
          if(matches.length>100) el(group,"p","First 100 observations shown.");
        };
      }
    });
  }
  function impact() {
    page("What could break if I change this?");
    if(!active) return el(content,"p","Analyze a repository to inspect its references.");
    const index=active.architecture.index;
    el(content,"p","Possible impact from static evidence. Inferred calls may not run. Route decorators may omit prefixes. Coverage · "+(index.limits.join(", ")||"indexed files"));
    const row=el(content,"div","","reviewRow");
    const query=input(row,"Find file, symbol or endpoint");
    function picker(label,choices) {
      const select=el(row,"select");
      select.setAttribute("aria-label",label);
      for(const [key,text] of choices) el(select,"option",text).value=key;
      return select;
    }
    const depth=picker("Dependency depth",[1,2,3,4,5].map(n=>[n,"Depth "+n]));
    depth.value="2";
    const filter=picker("Relationships",[["all","All relationships"],["call","Calls"],["import","Imports"]]);
    const split=el(content,"div","","reviewSplit");
    const results=el(split,"div");
    const detail=el(split,"div");
    const choices=[...index.files,...index.symbols];
    const label=n=>[...(n.routes||[]),n.name,n.path].filter(Boolean).join(" · ");
    let selected=choices.find(n=>n.path===state.activeFilePath)||choices[0];
    function search() {
      results.replaceChildren();
      const matches=choices.filter(n=>label(n).toLowerCase().includes(query.value.trim().toLowerCase()));
      el(results,"small",matches.length+" matches · up to 60 shown");
      for(const n of matches.slice(0,60)) {
        const b=button(results,label(n),()=>{
          selected=n;
          for(const other of results.querySelectorAll("button")) other.setAttribute("aria-pressed",String(other===b));
          draw();
        });
        b.setAttribute("aria-pressed",String(n===selected));
      }
    }
    function draw() {
      detail.replaceChildren();
      if(!selected) return;
      const report=changeImpact(index,selected,depth.value,filter.value);
      const graph=el(detail,"div","","reviewGraph impactMap");
      const root=button(graph,label(selected),()=>source(selected.path,selected.start,selected.end));
      root.className="reviewPrimary";
      const actions=el(graph,"div","","reviewRow");
      button(actions,"Download impact",()=>download("Change impact",{selected,report,depth:depth.value,filter:filter.value}));
      button(actions,"Architecture",()=>{dialog.close();navigateStudio(6);lab.locate(selected.path);});
      button(actions,"Ask Codie",()=>ask(selected.path,"Which callers depend on "+(selected.name||selected.path)+"?",selected.start,selected.end));
      function group(title,sites) {
        if(!sites.length) return;
        const section=el(graph,"details");
        section.open=title!=="Unresolved";
        el(section,"summary",title+" · "+sites.length);
        for(const e of sites.slice(0,40)) {
          const line=el(section,"div","","impactEdge");
          el(line,"small",e.kind+" · "+e.confidence);
          button(line,e.path+":"+e.start+" → "+(e.target||e.name),()=>source(e.path,e.start,e.end));
          if(e.kind==="call") button(line,"Trace",()=>{dialog.close();navigateStudio(6);lab.trace(e);});
        }
        if(sites.length>40) el(section,"small","First 40 sites shown. Narrow the selection for details.");
      }
      for(let i=1;i<=Number(depth.value);i++) group(i===1?"Direct incoming":"Indirect · "+i+" steps",
        report.callers.filter(c=>c.distance===i).map(c=>c.site));
      group("Outgoing",report.direct);
      group("Unresolved",report.unresolved);
      el(detail,"h3",report.paths.length+" potentially affected files");
      el(detail,"p",report.paths.length?"Check the listed consumers for changed return shapes, error handling and argument order.":
        "No incoming references matched. Dynamic calls, aliases and omitted files may still depend on this code.");
      for(const n of report.boundaries.slice(0,10)) button(detail,n.routes.join(", "),()=>source(n.path,n.start,n.end));
      el(detail,"p",report.tests.length?"Inspect linked tests before and after the change.":"No linked test found here. Add a focused regression for the existing behavior.");
      for(const path of report.tests) button(detail,path,()=>source(path));
    }
    query.oninput=search;
    depth.onchange=filter.onchange=draw;
    search();
    draw();
    query.focus();
  }
  function show() {
    revisions();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  dialog.onclose=()=>request?.abort();
  bar.addEventListener("click",event=>{
    for(const item of bar.children) item.setAttribute("aria-pressed",String(item===event.target));
  });
  button(bar,"Revisions",revisions);
  button(bar,"Change impact",impact);
  button(bar,"Code health",health);
  button(bar,"Contribute",contribute);
  button(bar,"Downloads",reports);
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
