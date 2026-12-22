function mountExplorer(index) {
  const view = elements.tabCodeView,
    code = elements.codeViewerBlock;
  const panel = document.createElement("aside"),
    toolbar = document.createElement("div");
  panel.className = "contextPane";
  toolbar.className = "sourceTools";
  document.querySelector("#architecturePanel").after(panel);
  view.prepend(toolbar);
  toolbar.innerHTML = `<div class="fileTabs"></div><div class="sourceBar">
 <input type="search" aria-label="Find file or symbol" placeholder="Go to file or symbol…"><input type="search" aria-label="Find in file" placeholder="Find in file">
 <input aria-label="Jump to line or range" placeholder="Line 1–5"><button data-inspect>Context</button></div>
 <div class="sourceResults" hidden><section></section></div><output></output>`;
  const [quick, find, jump] = toolbar.querySelectorAll("input"),
    tabs = toolbar.firstChild,
    overlay = toolbar.querySelector(".sourceResults"),
    out = toolbar.querySelector("output");
  const recent = [],
    open = new Set();
  let path,
    lines = [],
    start,
    end,
    match = -1,
    visible = !narrowStudio.matches;
  const button = (host, label, click) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = click;
    host.append(b);
    return b;
  };
  function txt(tag, value) {
    const el = document.createElement(tag);
    el.textContent = value;
    panel.append(el);
    return el;
  }
  function toggle(on) {
    visible = on;
    panel.hidden = !on;
    toolbar.querySelector("[data-inspect]").setAttribute("aria-expanded", on);
  }
  toolbar.querySelector("[data-inspect]").onclick = () => toggle(!visible);
  function results() {
    const host = overlay.firstElementChild;
    host.replaceChildren();
    const choices = [
      ...recent.map((path) => ({ path, name: "Recent" })),
      ...index.files,
      ...index.symbols,
    ];
    for (const f of choices
      .filter((f) =>
        (f.path + " " + (f.name || ""))
          .toLowerCase()
          .includes(quick.value.toLowerCase()),
      )
      .slice(0, 80)) {
      button(
        host,
        (f.name ? f.name + " · " : "") +
          f.path +
          (f.start ? ":" + f.start : ""),
        () => {
          overlay.hidden = true;
          openFileInViewer(f.path, f.start, f.end);
        },
      );
    }
    if (!host.childElementCount)
      host.textContent = "No matching file or declaration";
  }
  quick.onfocus = quick.oninput = quick.onclick = () => {
    overlay.hidden=false;
    results();
  };
  // Keep focus in the search field through pointer selection, including sandboxed frames.
  overlay.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
  quick.onkeydown=e=>{
    if(e.key==="Enter"&&!overlay.hidden){e.preventDefault();overlay.querySelector("button")?.click()}
  };
  toolbar.onfocusout=e=>{if(!overlay.contains(e.relatedTarget)&&e.relatedTarget!==quick)overlay.hidden=true};
  const keys = (e) => {
    if (destination !== 7) return;
    if (e.key === "Escape") {
      overlay.hidden = true;
      if (narrowStudio.matches) toggle(false);
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      quick.focus();
    }
  };
  document.addEventListener("keydown", keys);
  find.oninput = () => (match = -1);
  find.onkeydown = (e) => {
    if (e.key !== "Enter" || !find.value || !lines.length) return;
    for (let n = 1; n <= lines.length; n++) {
      const i = (match + n) % lines.length;
      if (lines[i].toLowerCase().includes(find.value.toLowerCase())) {
        match = i;
        openFileInViewer(path, i + 1, i + 1);
        return;
      }
    }
    out.textContent = "No match";
  };
  jump.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    const m = jump.value.trim().match(/^(\d+)(?:[-–:](\d+))?$/);
    if (
      !m ||
      +m[1] < 1 ||
      +(m[2] || m[1]) < +m[1] ||
      +(m[2] || m[1]) > lines.length
    ) {
      out.textContent = "Choose lines 1–" + lines.length;
      return;
    }
    openFileInViewer(path, +m[1], +(m[2] || m[1]));
  };
  // Soft break points do not insert whitespace into a copied path or symbol.
  function sourceLabel(el, value) {
    const parts = value.split(/(?<=[/_.-])|(?<=[a-z0-9])(?=[A-Z])/);
    el.replaceChildren();
    parts.forEach((part, i) => {
      if (i) el.append(document.createElement("wbr"));
      el.append(part);
    });
    el.title = value;
  }
  function describe() {
    panel.replaceChildren();
    button(panel, "Close", () => toggle(false)).className = "paneClose";
    txt("small", "CODE CONTEXT");
    if (!path) {
      txt("p", "Choose a file or use Go to… to find a declaration.");
      return;
    }
    const defs = index.symbols.filter((s) => s.path === path);
    const selected = defs
      .filter((s) => s.start <= start && s.end >= end)
      .sort((a, b) => a.end - a.start - (b.end - b.start))[0];
    const first = selected?.start || start,
      last = selected?.end || end;
    const name = selected?.name || path.split("/").pop();
    const heading = txt("h3", "");
    heading.classList.toggle("longSymbol", name.length > 15);
    sourceLabel(heading, name);
    sourceLabel(txt("p", ""), path + " · " + start + "–" + end);
    const calls = index.edges.filter(
      (e) =>
        e.target === path && (!selected || e.definition === selected.start),
    );
    const deps = index.edges.filter(
      (e) =>
        e.path === path &&
        (!selected ||
          e.kind === "import" ||
          (e.start >= first && e.start <= last)),
    );
    const site =
      deps.find(
        (e) => e.kind === "call" && e.start >= start && e.start <= end,
      ) ||
      deps.find((e) => e.kind === "call") ||
      calls.find((e) => e.kind === "call");
    const ask = (question) => {
      state.selection = { path, start, end, revision: index.revision };
      navigateStudio(8);
      elements.chatInput.value = question;
      elements.chatInput.focus();
    };
    if (lines.length) {
      const actions = txt("div", "");
      button(actions, "Explain selection", () =>
        ask("Explain the selected code and its purpose in " + path),
      );
      button(actions, "Ask Copilot", () => ask(""));
      button(actions, "Copy lines", () =>
        copyStudio(lines.slice(start - 1, end).join("\n")),
      );
      button(actions, "Show on graph", () => {
        navigateStudio(6);
        lab.locate(path);
      });
      if (site)
        button(actions, "Trace call", () => {
          navigateStudio(6);
          lab.trace(site);
        });
    }
    function list(title, items, label, go) {
      const group = txt("details", "");
      const head = document.createElement("summary");
      head.textContent = title + " · " + items.length;
      group.append(head);
      group.open = items.length > 0 && items.length <= 6;
      const fill = () => {
        if (group.open && group.childElementCount === 1)
          for (const item of items)
            sourceLabel(button(group, "", () => go(item)), label(item));
      };
      group.ontoggle = fill;
      fill();
    }
    const visit = (e) => openFileInViewer(e.path, e.start, e.end);
    list("Outline", defs, (s) => s.name + " · " + s.start, visit);
    list(
      "Callers & references",
      calls,
      (e) =>
        e.path +
        ":" +
        e.start +
        " · " +
        (e.caller || e.kind) +
        " · " +
        e.confidence,
      visit,
    );
    list(
      "Dependencies",
      deps,
      (e) =>
        e.name +
        " · " +
        (e.target || e.confidence) +
        (e.definition ? ":" + e.definition : ""),
      (e) =>
        e.target
          ? openFileInViewer(e.target, e.definition || 1, e.definition || 1)
          : visit(e),
    );
    if (!defs.length) txt("p", "No declarations indexed for this file.");
    txt(
      "p",
      "Calls are static candidates. Unresolved links open their source sites.",
    );
  }
  function loaded(data, file, a, b) {
    if (recent[0] !== file) {
      find.value = jump.value = "";
      match = -1;
    }
    path = file;
    lines = data.content ? data.content.split("\n").slice(0, data.loc) : [];
    start = a || 1;
    end = b || Math.min(40, lines.length);
    out.textContent =
      file.split("/").join("  ›  ") +
      (lines.length ? " · L" + start + "–" + end : " · Empty file") +
      (data.content.length > 100000 ? " · Plain text for large files" : "");
    if (recent.includes(file)) recent.splice(recent.indexOf(file), 1);
    recent.unshift(file);
    recent.splice(12);
    open.add(file);
    tabs.replaceChildren();
    for (const p of open) {
      const tab = button(tabs, p.split("/").pop(), () => openFileInViewer(p));
      tab.title = p;
      tab.setAttribute("aria-pressed", String(p === file));
      if (p !== file)
        button(tabs, "×", (e) => {
          open.delete(p);
          tab.remove();
          e.target.remove();
        }).setAttribute("aria-label", "Close " + p);
    }
    describe();
    if (narrowStudio.matches) toggle(false);
    parent.postMessage(
      { kind: "source", id: state.repoId, path, start, end },
      new URL(document.URL).origin,
    );
  }
  const selection = () => {
    const sel = getSelection();
    if (
      !path ||
      !sel?.rangeCount ||
      sel.isCollapsed ||
      !code.contains(sel.anchorNode) ||
      !code.contains(sel.focusNode)
    )
      return;
    const range = sel.getRangeAt(0),
      pre = range.cloneRange();
    pre.selectNodeContents(code);
    pre.setEnd(range.startContainer, range.startOffset);
    start = pre.toString().split("\n").length;
    end = Math.min(
      lines.length,
      start + sel.toString().replace(/\n$/, "").split("\n").length - 1,
    );
    out.textContent = path + " · Selected lines " + start + "–" + end;
    describe();
    toggle(true);
  };
  code.onmouseup = code.onkeyup = selection;
  describe();
  toggle(visible);
  return {
    loaded,
    clear() {
      path = null;
      lines = [];
      describe();
      out.textContent = "";
    },
    dispose() {
      panel.remove();
      toolbar.remove();
      document.removeEventListener("keydown", keys);
      code.onmouseup = code.onkeyup = null;
    },
  };
}
async function copyStudio(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied");
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    document.body.append(box);
    box.select();
    try {
      if (!document.execCommand("copy")) throw Error();
      showToast("Copied");
    } catch {
      showToast("Select the text and copy with your keyboard", "error");
    } finally {
      box.remove();
    }
  }
}
