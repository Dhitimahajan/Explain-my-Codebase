// Plain text keeps repository-supplied names and notes inert when opened.
function studioReport(data, title, extra={}) {
  const index=data.architecture.index;
  const git=data.git;
  const lines=[title,git?.repository||data.repo_name,"Git commit · "+(git?.sha||"not pinned"),
    "Snapshot · "+index.revision,"Coverage · scanned files only, filtered and redacted. "+
    (index.limits.length?"Limits reached: "+index.limits.join(", "):"Standard scan limits apply."),
    "Static observations only. Unresolved references and dynamic behavior may be missing.",""];
  function cite(path,line=1) {
    if(!git || git.connected) return path+":"+line;
    return "https://github.com/"+git.repository+"/blob/"+git.sha+"/"+path.split("/").map(encodeURIComponent).join("/")+"#L"+line;
  }
  const site=e=>cite(e.path,e.start)+"  --"+e.kind+" ["+e.confidence+"]-->  "+(e.target||"unresolved: "+e.name);
  switch(title) {
    case "Overview":
      lines.push(index.files.length+" files · "+index.symbols.length+" symbols · "+index.edges.length+" relationships");
      for(const f of index.files) lines.push(f.language+" · "+cite(f.path));
      break;
    case "Architecture":
      lines.push("Groups inferred from paths");
      for(const group of new Set(index.files.map(f=>f.category))) {
        lines.push("",group);
        for(const f of index.files.filter(f=>f.category===group)) lines.push(cite(f.path));
      }
      break;
    case "Dependency diagram":
      lines.push("Source site  -->  candidate destination",...index.edges.map(site));
      break;
    case "Dependency summary":
      for(const f of index.files) {
        const edges=index.edges.filter(e=>e.path===f.path);
        lines.push(cite(f.path)+" · "+new Set(edges.map(e=>e.target).filter(Boolean)).size+
          " target files · "+edges.filter(e=>e.confidence==="unresolved").length+" unresolved sites");
      }
      break;
    case "Onboarding":
      lines.push("Read available project instructions, trace an entry point and inspect a test.",
        "Confirm the issue with maintainers. Fork if needed, branch, verify the change and describe evidence in a PR.");
      for(const f of index.files.filter(f=>f.entry||f.category==="Testing"||/readme|contributing/i.test(f.path)))
        lines.push(cite(f.path,f.entry||1));
      if(!lines.some(l=>l.includes("#L")||l.endsWith(":1"))) lines.push(cite(index.files[0].path));
      break;
    case "Change impact": {
      const {report,selected,depth,filter}=extra;
      lines.push(cite(selected.path,selected.start)+" · "+(selected.name||selected.path),
        "Depth "+depth+" · "+filter,"Potential consequences only. Verify caller contracts and run relevant tests.",
        ...report.callers.map(c=>"Step "+c.distance+" · "+site(c.site)), "Outgoing",
        ...report.direct.map(site),"Unresolved",...report.unresolved.map(site),"Linked test candidates",...report.tests);
      break;
    }
    case "Private learning":
      if(extra.revision!==index.revision) throw Error("Study snapshot mismatch");
      lines.push("Private · includes journal text. Do not publish.",
        ...extra.entries.map(e=>cite(e.path,e.start)+" through L"+e.end+" · "+e.text),
        "Self-reported understanding",...extra.completed.map(p=>cite(p)),
        "Revisit",...extra.review.map(p=>cite(p)),
        "Recorded attempts · not a mastery score",
        ...extra.attempts.map(a=>cite(a.path)+" · "+a.topic+" · "+(a.correct?"correct":"review")+" · hints "+(a.hints??"unknown")));
      break;
    default: throw Error("Unknown report");
  }
  return lines.join("\n");
}
