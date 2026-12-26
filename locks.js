// Keep every candidate until the joint clues identify exactly one sequence.
const cache = new Map();
export function candidates(n) {
  if (!cache.has(n)) {
    const pool = [];
    for (let j = 0; j < 3 ** n; j++) {
      const row = Array.from(
        { length: n },
        (_, i) => 1 + (Math.floor(j / 3 ** i) % 3),
      );
      if (new Set(row).size === 3) pool.push(row);
    }
    cache.set(n, pool);
  }
  return cache.get(n);
}
const count = (row, k) => row.filter((x) => x === k).length;
const matches = (a, b) => a.reduce((t, x, i) => t + (x === b[i]), 0);
const compare = (a, b) => (a === b ? "=" : a > b ? ">" : "<");
export function lock(level, i, random = Math.random) {
  const size = level < 4 ? 4 : level < 12 ? 5 : 6,
    all = candidates(size);
  const one = (arr) => arr[Math.floor(random() * arr.length)],
    answer = one(all),
    mode = (level + i) % 3;
  const options = [];
  function clue(text, fn) {
    const target = fn(answer);
    options.push({ line: text + " " + target, test: (r) => fn(r) === target });
  }
  if (mode === 1 || level >= 10) {
    for (let j = 0; j < 12; j++) {
      const guess = one(all);
      if (guess === answer) continue;
      clue(guess.join(" ") + " · exact matches", (r) => matches(r, guess));
    }
  }
  if (mode !== 1 || level >= 10) {
    for (let j = 0; j < size; j++) {
      for (let k = j + 1; k < size; k++) {
        const a = "P" + (j + 1),
          b = "P" + (k + 1);
        if (mode !== 2 || level >= 10)
          clue(a + " + " + b + " =", (r) => r[j] + r[k]);
        if (mode !== 0 || level >= 10) {
          const sign = compare(answer[j], answer[k]);
          options.push({
            line: a + " " + sign + " " + b,
            test: (r) => compare(r[j], r[k]) === sign,
          });
        }
      }
    }
    for (let j = 1; j <= 3; j++)
      clue("Uses of " + j + " =", (r) => count(r, j));
    clue(
      "Changes between neighbors =",
      (r) => r.slice(1).filter((v, j) => v !== r[j]).length,
    );
  }
  // Equality-free position exclusions also guarantee termination for symmetric cases.
  for (let j = 0; j < size; j++)
    for (let k = 1; k <= 3; k++)
      if (answer[j] !== k)
        options.push({
          line: "P" + (j + 1) + " ≠ " + k,
          test: (r) => r[j] !== k,
          weak: true,
        });
  let possible = all;
  const chosen = [];
  while (possible.length > 1) {
    let cuts = options
      .map((c) => ({ ...c, left: possible.filter(c.test) }))
      .filter((c) => c.left.length < possible.length);
    if (cuts.some((c) => !c.weak)) cuts = cuts.filter((c) => !c.weak);
    cuts.sort(
      (a, b) =>
        Math.abs(a.left.length - possible.length * 0.38) -
        Math.abs(b.left.length - possible.length * 0.38),
    );
    const use = one(cuts.slice(0, Math.min(4, cuts.length)));
    chosen.push(use);
    possible = use.left;
  }
  for (let j = chosen.length - 1; j >= 0; j--) {
    if (
      all.filter((row) => chosen.every((c, k) => k === j || c.test(row)))
        .length === 1
    )
      chosen.splice(j, 1);
  }
  if (chosen.length < 2) return lock(level, i, random);
  const halves = [[], []];
  chosen.forEach((c, j) => halves[j % 2].push(c));
  return { answer, halves };
}
