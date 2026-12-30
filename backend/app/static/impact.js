// Traverse only observed sites. Keep inferred calls separate from confirmed imports.
function changeImpact(index, selected, depth=2, filter="all") {
  const symbols = new Map();
  for (const item of index.symbols) {
    if(!symbols.has(item.path)) symbols.set(item.path,[]);
    symbols.get(item.path).push(item);
  }
  const incoming=new Map(), outgoing=new Map(), unresolved=[];
  function add(map,key,edge) {
    if(!map.has(key)) map.set(key,[]);
    map.get(key).push(edge);
  }
  function contains(node,edge) {
    return !node.name || (edge.start>=node.start && edge.start<=node.end);
  }
  for (const e of index.edges) {
    if (filter!=="all" && e.kind!==filter) continue;
    if (!e.target || e.confidence==="unresolved") {
      if(e.path===selected.path && contains(selected,e)) unresolved.push(e);
      continue;
    }
    add(incoming,e.target,e);
    add(outgoing,e.path,e);
  }
  const direct=(outgoing.get(selected.path)||[]).filter(e=>contains(selected,e));
  const filesByPath=new Map(index.files.map(f=>[f.path,f]));
  const callers=[], seen=new Set(), queue=[{node:selected,distance:0}];
  const maximum=Math.min(5,Math.max(1,Number(depth)||1));
  for(let cursor=0;cursor<queue.length;cursor++) {
    const {node,distance}=queue[cursor];
    if(distance>=maximum || seen.has(node)) continue;
    seen.add(node);
    for(const site of incoming.get(node.path)||[]) {
      if(node.name && (site.kind!=="call" || site.definition!==node.start || site.symbol!==node.name)) continue;
      const parents=(symbols.get(site.path)||[]).filter(s=>s.name===site.caller && contains(s,site));
      const parent=parents.length===1?parents[0]:null;
      callers.push({site,distance:distance+1,parent});
      if(selected.name) {
        if(parent) queue.push({node:parent,distance:distance+1});
      } else {
        const file = filesByPath.get(site.path);
        if(file) queue.push({node:file,distance:distance+1});
      }
    }
  }
  const paths=[...new Set(callers.map(row=>row.site.path))];
  const tests=paths.filter(p=>/(^|[./_-])(__tests__|tests?|spec)([./_-]|$)/i.test(p));
  const boundaries=index.symbols.filter(s=>s.routes?.length && (s.path===selected.path || paths.includes(s.path)));
  return {callers,direct,unresolved,paths,tests,boundaries};
}
