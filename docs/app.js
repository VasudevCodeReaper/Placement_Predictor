/* The page: five curves, six choices and one number. The trained model is in model.js, its test in test.js. */

const FROM = 35, TO = 100;      // the marks on the axis
const CALM = matchMedia("(prefers-reduced-motion: reduce)");

const MARKS = [
  { name: "10th grade", column: "ssc_percentage", start: 60 },
  { name: "12th grade", column: "hsc_percentage", start: 70 },
  { name: "Degree", column: "degree_percentage", start: 65 },
  { name: "Employability test", column: "emp_test_percentage", start: 71 },
  { name: "MBA", column: "mba_percent", start: 64 },
];

// Each option has its own column with a 0 or a 1. The first one has none: it is what's left when the others are 0.
const CHOICES = [
  { name: "Work experience", options: { No: "", Yes: "work_experience_Yes" }, start: "No" },
  { name: "MBA specialisation", options: { "Marketing & Finance": "", "Marketing & HR": "specialisation_Mkt&HR" }, start: "Marketing & Finance" },
  { name: "12th grade subject", options: { Arts: "", Commerce: "hsc_subject_Commerce", Science: "hsc_subject_Science" }, start: "Commerce" },
  { name: "10th grade board", options: { Central: "", Other: "ssc_board_Others" }, start: "Central" },
  { name: "12th grade board", options: { Central: "", Other: "hsc_board_Others" }, start: "Other" },
  { name: "Gender", options: { Female: "", Male: "gender_M" }, start: "Male" },
];

const find = id => document.getElementById(id);
const columnOf = name => MODEL.columns.indexOf(name);
const whole = chance => Math.min(99, Math.max(1, Math.round(chance * 100)));   // nothing is ever 0% or 100% sure
const percent = chance => `${whole(chance)}%`;

function make(tag, className, parent, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

// ------------------------------------------------------------ the model

const student = MODEL.columns.map(() => 0);

/* Every tree asks a few questions and ends in a number. Their sum is the answer. */
function chanceOf(row) {
  let sum = Math.log(MODEL.start / (1 - MODEL.start));
  for (let node of MODEL.trees) {
    while (Array.isArray(node)) {
      const [column, limit, smaller, other] = node;
      node = Math.fround(row[column]) < Math.fround(limit) ? smaller : other;
    }
    sum += node;
  }
  return 1 / (1 + Math.exp(-sum));
}

/* The answer if some columns were different. */
function chanceIf(changes) {
  const row = [...student];
  for (const [column, value] of changes) row[column] = value;
  return chanceOf(row);
}

/* Between two limits nothing changes, so asking once per step gives the exact curve. */
function stepsOf(column) {
  const limits = new Set();
  const collect = node => {
    if (!Array.isArray(node)) return;
    if (node[0] === column) limits.add(Math.fround(node[1]));
    collect(node[2]);
    collect(node[3]);
  };
  MODEL.trees.forEach(collect);
  return [FROM, ...[...limits].filter(x => x > FROM && x < TO).sort((a, b) => a - b)];
}

// ------------------------------------------------------------ the five curves

const along = mark => (Math.min(TO, Math.max(FROM, mark)) - FROM) / (TO - FROM) * 100;

for (const mark of MARKS) {
  mark.index = columnOf(mark.column);
  mark.steps = stepsOf(mark.index);
  mark.shown = mark.steps.map(() => 0);
  student[mark.index] = mark.start;

  const box = make("div", "mark", find("marks"));
  const plot = make("div", "plot", box);
  plot.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="wash"/><path class="curve"/></svg>`;
  [mark.wash, mark.curve] = plot.querySelectorAll("path");
  mark.guess = make("i", "guess", plot);
  mark.bead = make("i", "bead", plot);
  const ticks = make("div", "ticks", box);
  for (const at of [40, 60, 80, 100]) make("span", "", ticks, String(at)).style.left = `${along(at)}%`;

  const label = make("label", "", box);
  make("span", "", label, mark.name);
  const field = make("span", "field", label);
  mark.input = make("input", "", field);
  Object.assign(mark.input, { type: "number", inputMode: "numeric", min: 0, max: 100, step: "any", value: mark.start });
  make("span", "", field, "%");

  const set = value => {
    student[mark.index] = value;
    document.body.classList.add("touched");
    update();
  };
  mark.input.oninput = () => { if (mark.input.value && mark.input.validity.valid) set(mark.input.valueAsNumber); };
  mark.input.onblur = () => { mark.input.value = student[mark.index]; };

  const under = event => {
    const area = plot.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (event.clientX - area.left) / area.width));
    return Math.round(FROM + part * (TO - FROM));
  };
  const drag = event => { mark.input.value = under(event); set(under(event)); };
  plot.onpointerdown = event => { plot.setPointerCapture(event.pointerId); plot.classList.remove("asking"); drag(event); };
  plot.onpointermove = event => {
    if (plot.hasPointerCapture(event.pointerId)) return drag(event);
    if (event.pointerType !== "mouse") return;
    const value = under(event), chance = chanceIf([[mark.index, value]]);
    plot.classList.add("asking");
    mark.guess.style.left = `${along(value)}%`;
    mark.guess.style.top = `${100 - chance * 100}%`;
    mark.guess.dataset.says = `${value} → ${percent(chance)}`;
  };
  plot.onpointerleave = () => plot.classList.remove("asking");
}

// ------------------------------------------------------------ the six choices

for (const choice of CHOICES) {
  const group = make("fieldset", "", find("choices"));
  make("legend", "", group, choice.name);
  choice.columns = Object.values(choice.options).filter(Boolean).map(columnOf);
  choice.rows = Object.entries(choice.options).map(([name, column]) => {
    const changes = choice.columns.map(other => [other, other === columnOf(column) ? 1 : 0]);
    const label = make("label", "option", group);
    const input = make("input", "", label);
    Object.assign(input, { type: "radio", name: choice.name, checked: name === choice.start });
    make("span", "name", label, name);
    const dot = make("i", "", make("span", "track", label));
    const says = make("span", "says", label);
    const pick = () => { for (const [column, value] of changes) student[column] = value; };
    if (input.checked) pick();
    input.onchange = () => { pick(); update(); };
    return { name, changes, input, dot, says };
  });
}

// ------------------------------------------------------------ the test

function drawTest() {
  const right = TEST.placed.filter(p => p >= 0.5).length, alsoRight = TEST.notPlaced.filter(p => p < 0.5).length;
  const all = TEST.placed.length + TEST.notPlaced.length;
  find("score").textContent = `It was right for ${right + alsoRight} of ${all}. Always saying “placed” would have been right for ${TEST.placed.length}.`;

  const rows = [
    ["placed", `${TEST.placed.length} were placed. It said so for ${right}.`, TEST.placed, p => p >= 0.5],
    ["not", `${TEST.notPlaced.length} were not. It said so for ${alsoRight}.`, TEST.notPlaced, p => p < 0.5],
  ];
  for (const [name, text, chances, isRight] of rows) {
    const row = make("div", `row ${name}`, find("strip"));
    make("p", "", row, text);
    const heights = {};
    for (const p of chances) {
      const bin = Math.min(39, Math.floor(p * 40));
      heights[bin] = (heights[bin] ?? -1) + 1;
      const dot = make("i", isRight(p) ? "" : "wrong", row);
      dot.style.cssText = `--bin:${bin}; --up:${heights[bin]}`;
      dot.title = `The model said ${percent(p)}. ${name === "placed" ? "Placed" : "Not placed"}.`;
    }
  }
  const ends = make("div", "ends", find("strip"));
  for (const text of ["0%, surely not", "100%, surely placed"]) make("span", "", ends, text);
  make("div", "me", ends, "this student");
}

// ------------------------------------------------------------ showing the answer

const VERDICTS = [[0.9, "Very likely placed"], [0.6, "Likely placed"], [0.4, "Could go either way"], [0.1, "Probably not placed"], [0, "Very unlikely"]];
const root = document.documentElement;
let chance = 0, shown = 0, last = 0, running = false, speaking;

function update() {
  chance = chanceOf(student);
  for (const mark of MARKS) mark.target = mark.steps.map(step => chanceIf([[mark.index, step]]));

  for (const row of CHOICES.flatMap(choice => choice.rows)) {
    row.chance = chanceIf(row.changes);
    row.dot.style.left = `${row.chance * 100}%`;
    row.dot.classList.toggle("no", row.chance < 0.5);
    row.says.textContent = percent(row.chance);
  }

  const verdict = VERDICTS.find(([from]) => chance >= from)[1];
  find("verdict").textContent = verdict;
  const [work, specialisation] = CHOICES.map(choice => choice.rows.find(row => !row.input.checked));
  find("switches").textContent = `${work.name === "Yes" ? "With" : "Without"} work experience ${percent(work.chance)}, with ${specialisation.name} ${percent(specialisation.chance)}.`;
  document.body.classList.toggle("no", chance < 0.5);
  clearTimeout(speaking);
  speaking = setTimeout(() => { find("spoken").textContent = `${percent(chance)}. ${verdict}.`; }, 600);

  if (!running) {
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
}

/* Moves everything a little closer to where it belongs, until it is there. */
function frame(time) {
  const part = CALM.matches ? 1 : 1 - Math.exp(-Math.max(0, time - last) / 90);
  last = time;
  let moving = false;
  const closer = (from, to) => {
    if (Math.abs(to - from) < 0.0005) return to;
    moving = true;
    return from + (to - from) * part;
  };

  shown = closer(shown, chance);
  root.style.setProperty("--level", shown);
  find("number").textContent = whole(shown);
  for (const mark of MARKS) {
    mark.shown = mark.shown.map((from, i) => closer(from, mark.target[i]));
    let line = `M0 ${100 - mark.shown[0] * 100}`;
    mark.steps.forEach((step, i) => { if (i) line += `H${along(step)}V${100 - mark.shown[i] * 100}`; });
    line += "H100";
    mark.curve.setAttribute("d", line);
    mark.wash.setAttribute("d", `${line}V100H0Z`);
    mark.bead.style.left = `${along(student[mark.index])}%`;
  }
  running = moving;
  if (moving) requestAnimationFrame(frame);
}

drawTest();
update();
