// A repository is data, never markup. Keep SVG geometry separate from text labels.
function mountLab(index) {
  const byId = (id) => document.getElementById(id);
  const host = byId("mermaidContainer");
  const prior = host.parentElement;
  const card = document.createElement("section");
  card.className = "lab";
  prior.before(card);
  card.innerHTML = `
    <div class="labModes" role="group" aria-label="Architecture views">
      <button>Overview</button><button>Dependencies</button><button>Execution flow</button><button>Mermaid</button>
    </div>
    <div class="labFinder"><input type="search" placeholder="Find a module, file or symbol…" aria-label="Search architecture"><button>Reset layout</button></div>
    <div class="labResults"></div>
    <div class="labBoard">
      <div class="labGlass" tabindex="0" aria-label="Dependency canvas. Use arrows to pan and plus or minus to zoom.">
        <div class="labWorld"><svg class="labLinks" aria-hidden="true"></svg><div class="labNodes"></div></div>
        <svg class="labMini" aria-label="Minimap" role="img"></svg>
      </div>
    </div>
    <div class="labCaption"></div>
    <div class="labSteps"></div><section class="labInspect" hidden></section>`;
  const find = (sel) => card.querySelector(sel);
  const board = find(".labBoard"),
    glass = find(".labGlass"),
    world = find(".labWorld");
  const nodes = find(".labNodes"),
    links = find(".labLinks"),
    mini = find(".labMini");
  const inspector = find(".labInspect"),
    steps = find(".labSteps"),
    caption = find(".labCaption");
  board.append(inspector);
  const modes = Array.from(find(".labModes").children);
  const files = new Map(index.files.map((f) => [f.path, f]));
  const groups = new Map();
  for (const file of files.values()) {
    if (!groups.has(file.category)) groups.set(file.category, []);
    groups.get(file.category).push(file);
  }
  const labels = {
    Frontend: "panels-top-left",
    Backend: "server",
    Authentication: "key-round",
    Database: "database",
    API: "route",
    Services: "workflow",
    Utilities: "wrench",
    Testing: "flask-conical",
    Configuration: "settings",
    "AI & retrieval": "brain-circuit",
    Package: "package",
    "General / Core": "box",
    "Frontend UI": "monitor",
    "Database & Models": "database",
    Tests: "flask-conical",
    "API & Routes": "route",
    "Config & DevOps": "settings",
    "Services & Utils": "wrench",
    "Auth & Security": "lock",
  };
  const packageKey = (name) => ":pkg:" + name;
  const groupKey = (name) => ":group:" + name;
  const calls = index.edges.filter((e) => e.kind === "call");
  const expanded = new Set();
  const tests = new Set(index.files.filter(f => /^(Testing|Tests)$/.test(f.category)).map(f => f.path));
  let hideTests = false;
  const coverage = index.limits?.length
    ? "Partial coverage · limits reached for " + index.limits.join(", ") +
      (index.omitted_edges ? " · " + index.omitted_edges.toLocaleString() + " sites omitted" : "")
    : "";
  let mode = 0,
    selected = null,
    zoom = 1,
    x = 0,
    y = 0,
    bounds,
    drag,
    timer,
    sequence = [],
    step = 0;
  let vertices = new Map(),
    arrows = [],
    layouts = new Map(),
    moved = false;
  const text = (parent, tag, content) => {
    const node = document.createElement(tag);
    node.textContent = content;
    parent.append(node);
    return node;
  };
  const action = (parent, label, fn) => {
    const b = text(parent, "button", label);
    b.onclick = fn;
    return b;
  };
  const basename = (p) => p.split("/").pop();
  const keyFor = (p) =>
    mode === 0 && files.has(p) && !expanded.has(files.get(p).category)
      ? groupKey(files.get(p).category)
      : p;
  const target = (e) =>
    e.target || (e.confidence === "package" ? packageKey(e.name) : null);
  const svg = (parent, tag, attrs) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const insights = text(card, "details", "");
  insights.className = "labInsights";
  text(
    insights,
    "summary",
    "Repository insights · " +
      files.size +
      " files · " +
      index.symbols.length +
      " declarations",
  );
  text(
    insights,
    "p",
    "Indexed languages · " +
      [...new Set(index.files.map((f) => f.language))].join(" / "),
  );
  const packages = [
    ...new Set(
      index.edges.filter((e) => e.confidence === "package").map((e) => e.name),
    ),
  ];
  if (packages.length)
    text(
      insights,
      "p",
      "Package candidates from imports · " + packages.slice(0, 30).join(", "),
    );
  const weight = new Map();
  for (const e of index.edges)
    if (e.target) weight.set(e.target, (weight.get(e.target) || 0) + 1);
  text(
    insights,
    "h3",
    "Start with entry points and frequently referenced files",
  );
  for (const f of [...files.values()]
    .sort(
      (a, b) =>
        Number(!!b.entry) - Number(!!a.entry) ||
        (weight.get(b.path) || 0) - (weight.get(a.path) || 0),
    )
    .slice(0, 5))
    action(
      insights,
      f.path +
        " · " +
        (f.entry ? "entry L" + f.entry + " · " : "") +
        (weight.get(f.path) || 0) +
        " incoming sites",
      () => open(f.path, f.entry || 1),
    );
  for (const cycle of index.cycles)
    text(insights, "p", "Possible import cycle · " + cycle.join(", "));
  text(
    insights,
    "p",
    index.files.filter((f) => f.warning).length +
      " parse warnings · Python and JS/TS static analysis only. Dynamic calls, installed versions and runtime order are unknown. Snapshot " +
      index.revision,
  );
  function visibleFile(path) {
    return mode !== 1 || !hideTests || !tests.has(path);
  }
  function build() {
    vertices = new Map();
    arrows = [];
    function add(id, title, kind, paths, detail) {
      if (!vertices.has(id))
        vertices.set(id, { id, title, kind, paths, detail });
    }
    const relevant = mode === 2 ? sequence : index.edges;
    for (const f of files.values()) {
      if (!visibleFile(f.path)) continue;
      if (
        mode === 2 &&
        !sequence.some((e) => e.path === f.path || e.target === f.path)
      )
        continue;
      const key = keyFor(f.path);
      const group = groups.get(f.category);
      if (key === f.path)
        add(
          key,
          basename(key),
          f.category,
          [key],
          f.entry ? "Entry · L" + f.entry : f.category,
        );
      else
        add(
          key,
          f.category,
          f.category,
          group.map((a) => a.path),
          group.length +
            (group.length === 1 ? " file" : " files") +
            (group.some((a) => a.entry) ? " · Entry" : ""),
        );
    }
    const pairs = new Map();
    let packagesShown=0;
    for (const e of relevant) {
      if (!visibleFile(e.path) || !visibleFile(e.target)) continue;
      const a = keyFor(e.path),
        b = keyFor(target(e));
      if (!b) continue;
      if (!e.target) {
        if (mode === 0) continue;
        if(!vertices.has(b)&&++packagesShown>60)continue;
        add(b, e.name, "Package", [], "Package candidate");
      }
      if (!vertices.has(a) || !vertices.has(b) || a === b) continue;
      const key = JSON.stringify([a, b]);
      if (!pairs.has(key)) pairs.set(key, { a, b, sites: [] });
      pairs.get(key).sites.push(e);
    }
    arrows = [...pairs.values()];
    // Rank acyclic imports first. Remaining components fall back to a grid.
    const indegree = new Map([...vertices.keys()].map((k) => [k, 0]));
    for (const e of arrows) indegree.set(e.b, indegree.get(e.b) + 1);
    const queue = [...vertices.keys()].filter((k) => !indegree.get(k)),
      levels = new Map();
    for (const k of queue)
      for (const e of arrows)
        if (e.a === k) {
          levels.set(
            e.b,
            Math.max(levels.get(e.b) || 0, (levels.get(k) || 0) + 1),
          );
          indegree.set(e.b, indegree.get(e.b) - 1);
          if (!indegree.get(e.b)) queue.push(e.b);
        }
    const cols = Math.max(
      2,
      Math.min(5, 1 + Math.max(0, ...levels.values())),
      Math.ceil(Math.sqrt(vertices.size)),
    );
    const connected=new Set(arrows.flatMap(edge=>[edge.a,edge.b]));
    const heights = new Map();
    let i = 0;
    for (const v of vertices.values()) {
      const col =
        connected.has(v.id) && !indegree.get(v.id)
          ? (levels.get(v.id) || 0) % cols
          : i++ % cols;
      const row = heights.get(col) || 0;
      heights.set(col, row + 1);
      const pos = layouts.get(mode + "|" + v.id);
      v.x = pos?.x ?? col * 254;
      v.y = pos?.y ?? row * 136;
    }
  }
  function transform() {
    world.style.transform =
      "translate(" + x + "px," + y + "px) scale(" + zoom + ")";
    glass.style.backgroundPosition = x + "px " + y + "px";
    glass.style.backgroundSize = 20 * zoom + "px " + 20 * zoom + "px";
    const region = mini.lastElementChild;
    if (region)
      for (const [k, v] of Object.entries({
        x: -x / zoom,
        y: -y / zoom,
        width: glass.clientWidth / zoom,
        height: glass.clientHeight / zoom,
      }))
        region.setAttribute(k, v);
  }
  function fit() {
    if (!bounds || !glass.clientWidth) return;
    const [left, top, w, h] = bounds;
    zoom = Math.min(
      1.28,
      (glass.clientWidth - 20) / w,
      (glass.clientHeight - 20) / h,
    );
    x = (glass.clientWidth - w * zoom) / 2 - left * zoom;
    y = (glass.clientHeight - h * zoom) / 2 - top * zoom;
    transform();
  }
  function scale(
    factor,
    cx = glass.clientWidth / 2,
    cy = glass.clientHeight / 2,
  ) {
    const z = Math.max(0.035, Math.min(3, zoom * factor));
    x = cx - ((cx - x) * z) / zoom;
    y = cy - ((cy - y) * z) / zoom;
    zoom = z;
    transform();
  }
  function draw() {
    links.replaceChildren();
    mini.replaceChildren();
    const all = [...vertices.values()];
    if (!all.length) {
      bounds = null;
      return;
    }
    const xs = all.map((v) => v.x),
      ys = all.map((v) => v.y);
    const left = Math.min(...xs) - 20,
      top = Math.min(...ys) - 20;
    bounds = [
      left,
      top,
      Math.max(...xs) - left + 194,
      Math.max(...ys) - top + 84,
    ];
    mini.setAttribute("viewBox", bounds.join(" "));
    const defs = svg(links, "defs", {});
    for (const [kind, color] of [
      ["normal", "#718774"],
      ["in", "#a25130"],
      ["out", "#17503a"],
    ]) {
      const marker = svg(defs, "marker", {
        id: "arr-" + kind,
        markerWidth: 7,
        markerHeight: 7,
        refX: 6,
        refY: 3,
        orient: "auto",
      });
      svg(marker, "path", { d: "M0,0 L6,3 L0,6 Z", fill: color });
    }
    // Frame expanded siblings in canvas coordinates so boundaries follow drags.
    if(mode!==2)for(const [kind,items] of groups){
      const members=items.map(f=>vertices.get(f.path)).filter(Boolean);
      if(members.length<2||members.length>10)continue;
      const xs=members.map(v=>v.x),ys=members.map(v=>v.y);
      const x=Math.min(...xs)-14,y=Math.min(...ys)-20;
      const w=Math.max(...xs)-x+190,h=Math.max(...ys)-y+78;
      if(all.some(v=>v.kind!==kind&&v.x+176>x&&v.x<x+w&&v.y+64>y&&v.y<y+h))continue;
      svg(links,"rect",{x,y,width:w,height:h,rx:16,fill:"#dde6d32b",stroke:"#789577","stroke-dasharray":"5 4"});
      svg(links,"text",{x:x+12,y:y-4,fill:"#36563d","font-size":11}).textContent=kind;
    }
    focusToggle.hidden = mode !== 1 || !selected;
    if (focusToggle.hidden) focusToggle.setAttribute("aria-pressed", "false");
    const isolate = focused();
    const lit = new Set([selected]);
    for (const edge of arrows) {
      const a = vertices.get(edge.a),
        b = vertices.get(edge.b);
      const kind =
        selected === a.id ? "out" : selected === b.id ? "in" : "normal";
      if (isolate && kind === "normal") continue;
      if (kind !== "normal") {
        lit.add(a.id);
        lit.add(b.id);
      }
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      const sx = horizontal ? Math.sign(dx) * 88 : 0,
        sy = horizontal ? 0 : Math.sign(dy) * 32;
      const x1 = a.x + 88 + sx,
        y1 = a.y + 32 + sy,
        x2 = b.x + 88 - sx,
        y2 = b.y + 32 - sy;
      const curve = horizontal
        ? "C" + (x1 + sx * 0.6) + " " + y1 + " " + (x2 - sx * 0.6) + " " + y2
        : "C" + x1 + " " + (y1 + sy) + " " + x2 + " " + (y2 - sy);
      const path = svg(links, "path", {
        d: "M" + x1 + " " + y1 + curve + " " + x2 + " " + y2,
        fill: "none",
        stroke:
          kind === "in" ? "#a25130" : kind === "out" ? "#17503a" : "#718774",
        "stroke-width": kind === "normal" ? 1.5 : 2.5,
        opacity: selected && kind === "normal" ? 0.18 : 1,
        "marker-end": "url(#arr-" + kind + ")",
      });
      if (edge.sites.every((e) => e.confidence !== "static"))
        path.setAttribute("stroke-dasharray", "6 4");
      if (mode === 2 && edge.sites.includes(sequence[step]))
        path.classList.add("liveEdge");
      svg(path, "title", {}).textContent = edge.sites
        .map((e) => e.kind + " · " + e.path + ":" + e.start)
        .join("\n");
    }
    for (const v of all) {
      v.el.style.transform = "translate(" + v.x + "px," + v.y + "px)";
      v.el.classList.toggle("dim", !!selected && !lit.has(v.id));
      v.el.setAttribute("aria-pressed", String(selected === v.id));
      svg(mini, "rect", {
        x: v.x,
        y: v.y,
        width: 176,
        height: 64,
        fill: v.id === selected ? "#a25130" : "#63836a",
      });
    }
    svg(mini, "rect", {
      fill: "none",
      stroke: "#173e2a",
      "stroke-width": 2,
      "vector-effect": "non-scaling-stroke",
    });
    transform();
  }
  function exitFull() {
    card.classList.remove("fullLab");
    enlarge.textContent = "Expand";
  }
  function open(path, start, end = start) {
    stop();
    exitFull();
    openFileInViewer(path, start, end);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    const play = steps.querySelector("[data-play]");
    if (play) labelControl(play, "Play");
  }
  function inspect(id) {
    const v = vertices.get(id);
    selected = v ? id : null;
    draw();
    inspector.hidden = !v;
    inspector.replaceChildren();
    if (!v) return;
    action(inspector, "Close", () => {
      inspect(null);
      v.el.focus();
    }).className = "labClose";
    text(inspector, "small", v.kind + " · " + v.detail);
    text(inspector, "h3", v.title);
    const paths = new Set(v.paths);
    const inc = index.edges.filter(
      (e) => visibleFile(e.path) && (paths.has(e.target) || target(e) === id),
    );
    const out = index.edges.filter((e) => paths.has(e.path) && visibleFile(e.target));
    const defs = index.symbols.filter((s) => paths.has(s.path));
    const cycle = index.cycles.find((group) => group.some((p) => paths.has(p)));
    if (cycle)
      text(inspector, "p", "Potential import cycle · " + cycle.join(" / "));
    if (v.paths.length) {
      text(
        inspector,
        "p",
        v.paths.length +
          " indexed file(s) · " +
          defs.length +
          " declarations. Category inferred from paths.",
      );
      const row = text(inspector, "div", "");
      const group = id.startsWith(":group:");
      if (group || expanded.has(v.kind))
        action(row, group ? "Expand group" : "Collapse group", () => {
          if (group) expanded.add(v.kind);
          else expanded.delete(v.kind);
          render(0);
        });
      const f = files.get(v.paths[0]);
      action(row, "Open in Explorer", () => open(f.path, f.entry || 1));
      action(row, "Ask Copilot", () => {
        stop();
        exitFull();
          state.selection=f.lines?{path:f.path,start:1,end:Math.min(60,f.lines),revision:index.revision}:null;
        navigateStudio(8);
        elements.chatInput.value = "Explain " + f.path + " in this repository";
        elements.chatInput.focus();
      });
      const site = calls.find((e) => paths.has(e.path) || paths.has(e.target));
      if (site) action(row, "Trace call", () => trace(site));
      for (const p of v.paths) {
        const n = files.get(p);
        action(inspector, p + (n.entry ? " · entry L" + n.entry : ""), () =>
          open(p, n.entry || 1),
        );
        if (n.warning) text(inspector, "p", n.warning);
      }
    } else
      text(
        inspector,
        "p",
        "Imported name outside resolved files. Installation and runtime availability are unknown.",
      );
    function list(label, items, describe) {
      if (!items.length) return;
      // Multiple expressions on one line can have identical line-level evidence.
      // Group only identical destinations and keep the occurrence count.
      const sites = new Map();
      for (const e of items) {
        const key = JSON.stringify([describe(e), e.path, e.start, e.end, e.target, e.caller, e.conditional]);
        if (!sites.has(key)) sites.set(key, { e, count: 0 });
        sites.get(key).count++;
      }
      const box = text(inspector, "details", "");
      text(box, "summary", label + " · " + sites.size);
      box.ontoggle = () => {
        if (box.open && box.childElementCount === 1)
          for (const { e, count } of sites.values())
            action(box, describe(e) + " · " + e.path + ":" + e.start + (count > 1 ? " ×" + count : ""), () =>
              open(e.path, e.start, e.end),
            );
      };
    }
    list("Declarations", defs, (e) => e.kind + " " + e.name);
    list("Incoming", inc, (e) => e.kind + " " + e.name + " · " + e.confidence);
    list(
      "Outgoing & unresolved",
      out,
      (e) => e.kind + " " + e.name + " · " + e.confidence,
    );
    inspector.scrollTop = 0;
  }
  function trace(first) {
    stop();
    step = 0;
    sequence = [];
    const seen = new Set();
    let current = first;
    while (current && !seen.has(current) && sequence.length < 40) {
      sequence.push(current);
      seen.add(current);
      current =
        current.target &&
        calls.find(
          (e) => e.path === current.target && e.caller === current.symbol,
        );
    }
    render(2);
  }
  let request, frame;
  async function showStep(site) {
    request?.abort();
    const pending = request = new AbortController();
    const details = steps.querySelector(".stepSource");
    details.replaceChildren();
    text(details,"p",site.caller+" calls "+site.name+
      (site.conditional?" under a conditional branch":"")+
      (site.target?". Possible target · "+site.target+":"+site.definition:". Target unresolved. Playback stops here."));
    const code = text(details,"pre","Reading source…");
    try {
      const res=await analyzerFetch("/api/repo/"+state.repoId+"/file?path="+encodeURIComponent(site.path),{signal:pending.signal});
      if(!res.ok)throw Error();
      const data=await res.json();
      if(request!==pending)return;
      code.textContent=data.content.split("\n").slice(site.start-1,Math.min(site.end,site.start+4)).map((line,i)=>(i+site.start)+"   "+line.slice(0,240)).join("\n");
    } catch {
      if(request===pending)code.textContent="Source unavailable. Reopen this analysis.";
    }
  }
  function highlight() {
    const e = sequence[step];
    if (!e) return;
    showStep(e);
    selected = e.path;
    draw();
    const item = vertices.get(selected);
    if (item && zoom < 0.55) focusOn(item.id);
    steps.querySelector("[data-step]").textContent =
      step +
      1 +
      " / " +
      sequence.length +
      "  " +
      e.caller +
      " → " +
      e.name +
      " · " +
      e.confidence +
      (e.conditional ? " · conditional" : "") +
      " · " +
      e.path +
      ":" +
      e.start +
      "–" +
      e.end;
    for (const b of steps.querySelectorAll("[data-tick]")) {
      const position = Number(b.dataset.tick);
      b.setAttribute("aria-current", position === step ? "step" : "false");
      b.classList.toggle("visited", position < step);
      if (position === step) {
        // Scroll only the timeline. Playback must never move the workspace.
        const track = b.parentElement;
        const bounds = track.getBoundingClientRect(), tick = b.getBoundingClientRect();
        if (tick.left < bounds.left || tick.right > bounds.right)
          track.scrollLeft += tick.left - bounds.left - (bounds.width - tick.width) / 2;
      }
    }
    steps.querySelector("select").value = String(calls.indexOf(sequence[0]));
    if (step === sequence.length - 1) stop();
  }
  function labelControl(button, label) {
    const glyphs = {
      Previous: "M5 5v14M19 5 9 12l10 7Z",
      Play: "M7 4 20 12 7 20Z",
      Pause: "M8 5v14M16 5v14",
      Next: "M19 5v14M5 5l10 7-10 7Z",
      Reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
    };
    button.replaceChildren();
    const icon = svg(button, "svg", {
      viewBox: "0 0 24 24", width: 16, height: 16, "aria-hidden": "true",
      fill: "none", stroke: "currentColor", "stroke-width": 2,
      "stroke-linecap": "round", "stroke-linejoin": "round",
    });
    svg(icon, "path", { d: glyphs[label] });
    text(button, "span", label);
  }
  function playback() {
    if (!sequence.length) {
      text(steps, "p", "No supported calls found in this snapshot.");
      return;
    }
    const picker = text(steps, "select", "");
    picker.setAttribute("aria-label", "Choose a static call");
    calls.forEach((e, i) => {
      text(
        picker,
        "option",
        e.path + ":" + e.start + " · " + e.caller + " → " + e.name,
      ).value = i;
    });
    picker.onchange = () => trace(calls[Number(picker.value)]);
    const show = () => {
      const e = sequence[step];
      open(e.path, e.start, e.end);
    };
    action(steps, "", show).dataset.step = "";
    const controls = text(steps, "div", "");
    controls.className = "playbackControls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Playback controls");
    function control(label, handler) {
      const button = action(controls, "", handler);
      labelControl(button, label);
      return button;
    }
    control("Previous", () => {
      stop();
      step = Math.max(0, step - 1);
      highlight();
    });
    const play = control("Play", () => {
      if (timer) {
        stop();
        return;
      }
      if (step === sequence.length - 1) step = 0;
      highlight();
      if (sequence.length === 1) return;
      labelControl(play, "Pause");
      timer = setInterval(() => {
        if (!card.offsetWidth) {
          stop();
          return;
        }
        step++;
        highlight();
      }, 1650);
    });
    play.dataset.play = "";
    play.disabled = sequence.length === 1;
    control("Next", () => {
      stop();
      step = Math.min(step + 1, sequence.length - 1);
      highlight();
    });
    control("Reset", () => {
      stop();
      step = 0;
      highlight();
    });
    const track=text(steps,"div","");
    track.className = "callTimeline";
    track.setAttribute("role", "group");
    track.setAttribute("aria-label", "Static call timeline");
    sequence.forEach((site,i)=>{
      const b = action(track, "", () => { stop(); step = i; highlight(); });
      text(b, "span", String(i + 1).padStart(2, "0"));
      text(b, "strong", site.name);
      b.setAttribute("aria-label", "Step " + (i + 1) + " of " + sequence.length + ", " + site.name);
      b.dataset.tick=i;
      b.title=site.path+":"+site.start;
    });
    const details=text(steps,"div","");
    details.className="stepSource";
    details.setAttribute("aria-live","polite");
    highlight();
  }
  function focusOn(id) {
    const v = vertices.get(id);
    if (!v) return;
    zoom = Math.min(1.12, glass.clientWidth / 205);
    x = glass.clientWidth / 2 - (v.x + 88) * zoom;
    y = glass.clientHeight / 2 - (v.y + 32) * zoom;
    transform();
  }
  function render(next) {
    stop();
    request?.abort();
    prior.hidden=true;
    mode = next;
    filterTests.hidden = mode !== 1 || !tests.size;
    card.dataset.mode=next;
    selected = null;
    modes.forEach((btn, i) =>
      btn.setAttribute("aria-pressed", String(i === mode)),
    );
    steps.replaceChildren();
    nodes.replaceChildren();
    inspector.hidden = true;
    build();
    for (const v of vertices.values()) {
      const el = (v.el = action(nodes, "", () => {
        if (!moved) inspect(v.id);
      }));
      el.title = v.paths.length === 1 ? v.paths[0] : v.title;
      el.className = "labNode";
      el.dataset.key = v.id;
      el.dataset.family=v.kind;
      if(v.id.startsWith(":group:"))el.classList.add("moduleStack");
      const badge = text(el, "span", "");
      const icon = text(badge, "i", "");
      icon.dataset.lucide = labels[v.kind] || "box";
      if (!window.lucide) badge.textContent = v.kind[0];
      text(el, "strong", v.title);
      text(el, "small", v.detail);
      el.onkeydown = () => {
        moved = false;
      };
    }
    if (window.lucide) lucide.createIcons({ root: nodes });
    const note =
      mode === 2
        ? "Static call candidates · follows the first indexed call per target. Runtime order is unknown."
        : mode === 0
          ? "Grouped by inferred role · select a module to inspect or expand."
          : "Arrows point to dependencies. Dashed links are candidates. " +
            index.cycles.length +
            " potential import cycles. Up to 60 package candidates shown.";
    caption.textContent =
      (coverage ? coverage + ". " : "") + (mode === 1 && hideTests ? "Test files hidden. " : "") + note;
    draw();
    fit();
    if (mode === 2) playback();
  }
  modes[0].onclick = () => render(0);
  modes[1].onclick = () => render(1);
  modes[2].onclick = () =>
    trace(
      calls.find((e) => e.caller === "<module>" && e.target) ||
        calls.find((e) => e.target) ||
        calls[0],
    );
  modes[3].onclick = () => {
    exitFull();
    stop();
    prior.hidden=false;
    card.dataset.mode="mermaid";
    modes.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===3)));
    card.scrollIntoView({block:"start"});
  };
  const nav = text(board, "div", "");
  nav.className = "labZoom";
  action(nav, "−", () => scale(0.8)).setAttribute(
    "aria-label",
    "Zoom graph out",
  );
  action(nav, "Fit", fit);
  action(nav, "+", () => scale(1.25)).setAttribute(
    "aria-label",
    "Zoom graph in",
  );
  const enlarge = action(nav, "Expand", () => {
    if (card.classList.contains("fullLab")) exitFull();
    else {
      card.classList.add("fullLab");
      enlarge.textContent = "Exit full view";
    }
    requestAnimationFrame(fit);
  });
  find(".labFinder button").onclick = () => {
    layouts.clear();
    expanded.clear();
    render(mode);
  };
  const search = find("input"),
    results = find(".labResults");
  search.oninput = () => {
    results.replaceChildren();
    const term = search.value.trim().toLowerCase();
    if (!term) return;
    const matches = [...groups.keys()]
      .map((name) => ({ name }))
      .concat(index.symbols, index.files)
      .filter((row) => (row.name || row.path).toLowerCase().includes(term));
    for (const r of matches.slice(0, 20))
      action(
        results,
        (r.name || "") +
          (r.path ? " " + r.path : "") +
          (r.start ? ":" + r.start : ""),
        () => {
          results.replaceChildren();
          search.value = "";
          if (!r.path) expanded.delete(r.name);
          if (tests.has(r.path)) {
            hideTests = false;
            filterTests.textContent = "Hide tests";
          }
          render(r.path ? 1 : 0);
          const id = r.path || groupKey(r.name);
          focusOn(id);
          inspect(id);
          if (r.start)
            action(inspector, "Open " + r.name + " · L" + r.start, () =>
              open(r.path, r.start, r.end),
            );
        },
      );
    if (!matches.length) text(results, "p", "No indexed match");
  };
  glass.onwheel = (e) => {
    if (!e.ctrlKey && !e.metaKey && !card.classList.contains("fullLab")) return;
    e.preventDefault();
    const r = glass.getBoundingClientRect();
    scale(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top);
  };
  glass.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    moved = false;
    const el = e.target.closest(".labNode");
    const v = el && vertices.get(el.dataset.key);
    drag = { v, x: e.clientX, y: e.clientY, a: v ? v.x : x, b: v ? v.y : y };
    (el || glass).setPointerCapture(e.pointerId);
  };
  glass.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 4 && !moved) return;
    moved = true;
    if (!drag.v) {
      x = drag.a + dx;
      y = drag.b + dy;
      transform();
      return;
    }
    const v = drag.v;
    v.x = drag.a + dx / zoom;
    v.y = drag.b + dy / zoom;
    layouts.set(mode + "|" + v.id, { x: v.x, y: v.y });
    if (!frame) frame=requestAnimationFrame(()=>{frame=0;draw()});
  };
  glass.onpointerup = glass.onpointercancel = () => (drag = null);
  glass.onkeydown = (e) => {
    const offsets = {
      ArrowLeft: [40, 0],
      ArrowRight: [-40, 0],
      ArrowDown: [0, -40],
      ArrowUp: [0, 40],
    };
    if (Object.hasOwn(offsets, e.key)) {
      e.preventDefault();
      const [dx, dy] = offsets[e.key];
      x += dx;
      y += dy;
      transform();
    }
    if (e.key === "+") scale(1.25);
    if (e.key === "-") scale(0.8);
  };
  card.onkeydown = (e) => {
    if (e.key === "Escape") {
      exitFull();
      inspect(null);
      results.replaceChildren();
      stop();
    }
  };
  // Opening the inspector resizes the canvas after search has centered a file.
  // Keep that selection legible even when the full graph spans hundreds of nodes.
  const observer = new ResizeObserver(() => {
    if (!glass.clientWidth || !glass.clientHeight) return;
    if (vertices.has(selected)) focusOn(selected);
    else fit();
  });
  const focusToggle = action(find(".labFinder"), "Focus connections", () => {
    focusToggle.setAttribute("aria-pressed", String(!focused()));
    draw();
  });
  focusToggle.title = "Show only incoming and outgoing arrows for the selected node";
  function focused() {
    return mode === 1 && selected && focusToggle.getAttribute("aria-pressed") === "true";
  }
  const filterTests = action(find(".labFinder"), "Hide tests", () => {
    hideTests = !hideTests;
    filterTests.textContent = hideTests ? "Show tests" : "Hide tests";
    render(1);
  });
  observer.observe(glass);
  render(0);
  return {
    locate(path) {
      if (tests.has(path)) {
        hideTests = false;
        filterTests.textContent = "Hide tests";
      }
      switchTab("arch");
      render(1);
      inspect(path);
      requestAnimationFrame(()=>requestAnimationFrame(()=>focusOn(path)));
    },
    trace,
    dispose() {
      stop();
      request?.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      prior.hidden=false;
      card.remove();
    },
  };
}
