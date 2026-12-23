function mountCompanion(panel) {
  const launch = document.createElement("button");
  launch.className = "companionName";
  launch.setAttribute("aria-haspopup", "dialog");
  launch.setAttribute("aria-label", "Personalize assistant");
  panel.querySelector("div span").replaceWith(launch);
  const dialog = document.createElement("dialog");
  dialog.className = "companionSheet";
  dialog.setAttribute("aria-labelledby", "companionTitle");
  dialog.innerHTML = `<form>
    <small>Codebase Copilot</small><h2 id="companionTitle">Your companion</h2>
    <label>Assistant name<input name="name" maxlength="32" placeholder="Codie" autocomplete="off"></label>
    <label>Communication<select name="tone">
    <option>Adaptive</option><option>Professional</option><option>Casual</option>
    <option>Beginner-friendly</option><option>Humorous</option><option>Gen Z</option><option>Hinglish</option></select></label>
    <label>Teaching style<select name="style"><option>Balanced</option><option>Hint first</option>
    <option>Direct</option><option>Step by step</option></select></label>
    <p>Leave the name blank for Codie. Preferences stay encrypted on this server for your account. Local answers use source rules. Full tone adaptation needs a model.</p>
    <output role="alert"></output><div><button type="button">Cancel</button><button type="button">Save preferences</button></div>
  </form>`;
  panel.append(dialog);
  const form = dialog.querySelector("form");
  let profile;
  function paint(p) {
    profile = p;
    launch.textContent = p.name + "  ·  Personalize";
    elements.chatInput.placeholder = "Ask " + p.name + " about this codebase…";
  }
  const url = "/api/chat/preferences";
  launch.disabled = true;
  paint({name:"Codie", tone:"Adaptive", style:"Balanced"});
  async function load() {
    try {
      const res = await analyzerFetch(url);
      if (!res.ok) throw Error();
      if (dialog.isConnected) paint(await res.json());
    } catch {
      if (dialog.isConnected) showToast("Could not load assistant preferences", "error");
    } finally {
      launch.disabled = false;
    }
  }
  load();
  launch.onclick = () => {
    for (const key of Object.keys(profile)) form.elements.namedItem(key).value = profile[key];
    form.querySelector("output").textContent = "";
    dialog.showModal();
  };
  form.querySelector("button").onclick = () => dialog.close();
  form.querySelector("button:last-child").onclick = async event => {
    event.preventDefault();
    const save = form.querySelector("button:last-child");
    save.disabled = true;
    try {
      const res = await analyzerFetch(url, {
        method:"POST", body:JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (res.status === 422) throw Error("Check your name. Use letters, numbers, spaces or simple punctuation.");
      if (!res.ok) throw Error("Preferences unavailable. Please retry.");
      paint(await res.json());
      dialog.close();
    } catch (err) {
      form.querySelector("output").textContent = err.message;
    } finally {
      save.disabled = false;
    }
  };
  return () => {
    dialog.remove();
    const label = document.createElement("span");
    label.textContent = "Codebase Copilot";
    launch.replaceWith(label);
  };
}
