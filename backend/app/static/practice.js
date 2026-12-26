// Exact source facts and small reference exercises. No evaluation of input.
function exercises(lesson, index, difficulty = "Intermediate") {
  const {file, path, dependency, symbol} = lesson;
  const questions = [];
  function choice(topic, question, correct, alternatives, hint, explanation) {
    const options = [...new Set([correct,...alternatives])].sort();
    if (options.length > 1)
      questions.push({topic, question, options, correct, hints:[hint,explanation], explanation});
  }
  choice("Source literacy", "Which language did the index assign to " + path + "?",
    file.language, ["JavaScript","Python","TypeScript"], "Check the file extension.",
    "The scanner labels this file " + file.language + ". Check its syntax against that label.");
  if (symbol) choice("Declarations", "What kind of declaration is " + symbol.name + " at L" + symbol.start + "?",
    symbol.kind, ["function","class","variable"], "Look at the declaration keyword.",
    "The index records a " + symbol.kind + " here (" + symbol.confidence + ").");
  if (dependency) {
    choice("Dependencies", "Which target is linked to the " + dependency.kind + " of " +
      dependency.name + " on line " + dependency.start + "?",
      dependency.target, [path,...index.files.map(f => f.path).filter(p => p !== path).slice(0,2)],
      "Follow the outgoing connection from this file.",
      "The " + dependency.confidence + " edge points to " + dependency.target + ". Runtime order is unknown.");
  }
  choice("Architecture", "What can a static dependency graph establish?",
    "A source relationship", ["Exact runtime order","Measured execution time"],
    "Think about what was scanned.", "Analyzing source can identify relationships without executing a program.");
  const n = 2 + lesson.start % 7;
  questions.push(
    {topic:"Predict output", example:true, question:"What single number does this print?",
      code:"values = [" + n + ", 2, 1]\nprint(sum(values[:2]))", correct:String(n+2),
      hints:["Start at index zero.","The stop index is excluded."],
      explanation:"The slice contains " + n + " and 2. sum adds just those values."},
    {topic:"Find the bug", example:true, question:"Which single operator should replace + to read the final element?",
      code:"last = items[len(items) + 1]", correct:"-",
      hints:["Indices start at zero.","For three elements the final index is 2."],
      explanation:"For a nonempty list the final index is its length minus one."},
    {topic:"Write code", example:true, question:"Complete the return line with the variable times " + n + ". Use one * operation.",
      code:"def scale(x):\n    # Write the full return line",correct:"return x * " + n,
      accepts:value => new RegExp("^return\\s+(?:x\\s*\\*\\s*" + n + "|" + n + "\\s*\\*\\s*x)$").test(value.trim()),
      hints:["Start with return, followed by a space.","Use x and the multiplier with a single star."],
      explanation:"Multiplication scales x. This checks the requested expression shape only."}
  );
  for (const item of questions) {
    // A repeated educational example is the same task even in another module.
    const source = item.example ? item.topic === "Find the bug" ? "index" : n :
      item.topic === "Architecture" ? "static" : path;
    item.id = item.topic + "/" + source;
    if (item.options && difficulty === "Beginner") {
      item.options = item.options.filter(opt => opt === item.correct || opt === item.options.find(v => v !== item.correct));
    }
    if (difficulty === "Advanced" && item.options && item.topic !== "Architecture") {
      delete item.options;
      item.question += item.topic === "Dependencies" ? " Enter the exact path." : " Enter the indexed label.";
    }
  }
  return questions;
}

// A plain text control owns selection and IME. Highlight tokens via text nodes.
function codeEditor(host, code) {
  const editor = document.createElement("div");
  editor.className = "codeEditor";
  host.append(editor);
  function line(n) {
    const row = document.createElement("div");
    row.className = "codeLine";
    row.dataset.number = n;
    editor.append(row);
    return row;
  }
  function paint(target, value) {
    target.replaceChildren();
    for (const part of value.split(/(\b(?:return|def|if|else|True|False|None)\b|\b\d+\b|[+*=/-])/g)) {
      const span = document.createElement("span");
      span.className = /^\d+$/.test(part) ? "number" : /^(return|def|if|else|True|False|None)$/.test(part) ? "keyword" : "";
      span.textContent = part;
      target.append(span);
    }
  }
  paint(line(1),code.split("\n")[0]);
  const row = line(2);
  const mirror = document.createElement("div");
  mirror.className = "codeMirror";
  mirror.setAttribute("aria-hidden","true");
  const input = document.createElement("input");
  input.spellcheck = false;
  input.autocomplete = "off";
  input.placeholder = "return …";
  input.oninput = () => { paint(mirror,input.value); input.onscroll(); };
  input.onscroll = () => { mirror.scrollLeft = input.scrollLeft; };
  row.append(mirror,input);
  return input;
}
