// Coordinates use positive distance along the trail. The renderer maps it to -Z.
export const past = "Warden",
  present = "Seeker",
  lanes = [-6, 0, 6];
export const chapters = [
  [
    "The First Root",
    "The Choir split the valley into four worlds. Share your clues and strike the altars in order.",
    0,
    "tree bridge",
  ],
  [
    "The Mill Race",
    "In the flooded mill a waterwheel still turns, though its river is gone.",
    1,
    "sluice wheel",
  ],
  [
    "Dead Letters",
    "Three graves stand empty. One of them is still warm.",
    2,
    "bury gate",
  ],
  [
    "A Train at Dusk",
    "The last train never reached the station. Change its route.",
    3,
    "signal rail",
  ],
  [
    "The Bell Keeper",
    "A warning rings out of order. Listen to the stones.",
    4,
    "bell gate tree",
  ],
  [
    "Winter Reservoir",
    "An old survey marks three safe levels beneath the snow.",
    5,
    "wheel sluice bridge",
  ],
  [
    "The Glass Orchard",
    "The botanist grew a forest to conceal a single letter.",
    0,
    "tree bury bell",
  ],
  [
    "Below the Abbey",
    "The floor is flooded. A pressure seal waits behind the choir.",
    4,
    "sluice hold gate",
  ],
  [
    "The Signal House",
    "The station master wrote her warning backwards.",
    3,
    "mirror signal rail",
  ],
  [
    "A House Without Doors",
    "The family left the doors open. Someone sealed them from inside.",
    2,
    "bury wheel hold",
  ],
  [
    "Ashes on the Water",
    "They burned the crossings to keep the valley still.",
    1,
    "bridge mirror sluice",
  ],
  [
    "The White Telegraph",
    "Three signal fires cut through the blizzard. Only one is ours.",
    5,
    "signal tree bell",
  ],
  [
    "The Sunken Choir",
    "The bell keeper wrote the date of our arrival a century ago.",
    4,
    "bell sluice bury hold",
  ],
  [
    "Northbound",
    "Our names appear on the passenger list, written in fresh ink.",
    3,
    "wheel rail bridge mirror",
  ],
  [
    "The Unfinished Garden",
    "The roots remember every change we made.",
    0,
    "tree mirror tree hold",
  ],
  [
    "The Engine Room",
    "The engines run on the voices of the missing.",
    2,
    "wheel signal bell gate",
  ],
  [
    "The Black Tide",
    "Night falls at noon. The river is climbing back to its source.",
    1,
    "hold sluice wheel bridge",
  ],
  [
    "A Hundred Winters",
    "The ice has preserved every face except yours.",
    5,
    "bury mirror rail bell",
  ],
  [
    "The Broken Hour",
    "The tower has stopped. For a moment both skies have the same stars.",
    4,
    "bell hold tree wheel gate",
  ],
  [
    "Where Time Meets",
    "Silence the last five locks before the Choir learns your names.",
    0,
    "tree bury mirror bridge hold",
  ],
].map(([title, line, biome, types], i) => ({
  title,
  line,
  biome,
  types: types.split(" "),
  id: i,
}));
export const kinds = {
  tree: [
    "Plant a seed",
    ["Oak", "Pine", "Elm"],
    "The root survey",
    "Climb the hollow tree",
    "tree",
  ],
  bridge: [
    "Reinforce a span",
    ["West", "Central", "East"],
    "Bridge inspection",
    "Cross the restored bridge",
    "bridge",
  ],
  sluice: [
    "Close a sluice",
    ["Red", "Gold", "Blue"],
    "Flood gauge",
    "Follow the exposed causeway",
    "water",
  ],
  wheel: [
    "Set the pressure",
    ["4", "6", "8"],
    "Boiler plate",
    "Pass the lifted portcullis",
    "gate",
  ],
  bury: [
    "Bury the key",
    ["Fox", "Owl", "Stag"],
    "A weathered epitaph",
    "Dig up the key",
    "dig",
  ],
  gate: [
    "Fit a crest",
    ["Sun", "Star", "Moon"],
    "The lock engraving",
    "Go through the arch",
    "gate",
  ],
  signal: [
    "Wire a relay",
    ["I", "II", "III"],
    "Signal log",
    "Follow the lights across",
    "bridge",
  ],
  rail: [
    "Divert the train",
    ["North", "Main", "South"],
    "Dispatcher’s log",
    "Cross the cleared tracks",
    "rail",
  ],
  bell: [
    "Ring the bells",
    ["Bass", "Tenor", "Alto"],
    "Choir inscription",
    "Go through the arch",
    "gate",
  ],
  mirror: [
    "Turn the dials",
    ["Dawn", "Noon", "Dusk"],
    "Mirror cipher",
    "Cross the restored bridge",
    "bridge",
  ],
  hold: [
    "Anchor the seal",
    ["Wolf", "Hare", "Crow"],
    "Keeper’s note",
    "Cross while Warden stays on the seal",
    "gate",
  ],
};
export const point = (i) => 14 + i * 24;
export function station(level, i) {
  const type = chapters[level].types[i],
    [action, labels, document, goal, form] = kinds[type];
  const d = point(i),
    x = [0, -5, 5][(level + i) % 3];
  return {
    type,
    action,
    labels,
    document,
    goal,
    form,
    d,
    clue: { x, d: d - 7 },
    spots: lanes.map((x) => ({ x, d: d - 4 })),
  };
}
export const realms = ["Wild", "Inferno", "Frost", "Nexus"];
export function turn(a) {
  const step = a.input.length;
  return (step % 2) * 2 + ((Math.floor(step / 2) + a.i + a.level) % 2);
}
export function targets(s, a, role) {
  if (a.ending) return [];
  if (a.complete)
    return role === past
      ? []
      : [{ x: 0, d: s.d + 14, label: "Seal the rift", id: 5 }];
  if (!a.open)
    return s.spots.map((p, i) => ({
      ...p,
      label: i + 1 + " · " + ["Thorn", "Eye", "Bone"][i],
      id: i,
    }));
  if (role === present && ["tree", "dig"].includes(s.form) && !a.used)
    return [{ x: lanes[a.lane], d: s.d - 1.6, label: s.goal, id: 4 }];
  return [];
}
export function constrain(p, s, state, role, fromD = 0) {
  p.x = Math.max(-9.6, Math.min(9.6, p.x));
  p.d = Math.max(state.i ? s.d - 15 : 0, Math.min(s.d + 15, p.d));
  if (state.complete) return;
  const edge = s.d - 1.15,
    end = s.d + 6,
    x = lanes[state.lane] ?? 0;
  if (
    role === past ||
    !state.open ||
    (s.type === "hold" && !state.held) ||
    (!state.used && ["tree", "dig"].includes(s.form))
  )
    p.d = Math.min(p.d, edge);
  else if (p.d > edge && p.d < end) {
    if (Math.abs(p.x - x) > 1.43) {
      if (fromD > edge) p.x = x + Math.sign(p.x - x) * 1.43;
      else p.d = edge;
    }
  }
}
