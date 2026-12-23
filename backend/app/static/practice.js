// Exact source facts and small reference exercises. No evaluation of input.
function exercises(lesson, index) {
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
  return questions;
}
