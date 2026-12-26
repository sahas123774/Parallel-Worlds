// The host chooses a case. All clients receive the same index from the server.
export const sites = [
  {
    title: "Blackthorn House",
    intro:
      "A family portrait shows seven daughters. The records list six. Find the missing girl before her mother catches you.",
    rule: "Watch the changing doors. Keep an escape route open.",
    act: "The erased daughter",
    goal: "heirlooms",
    end: "A seventh daughter",
    final:
      "The mirror in the foyer clears. Elin stands beside her sisters. All of you make it out.",
    layout: "Climb the grand staircase and descend to the crypt.",
    color: 0xffaa57,
  },
  {
    title: "Mercy Hospital",
    intro:
      "Every night at 03:17 four monitors start beating in an empty ward. Reconnect the last shift’s patients to the record.",
    rule: "The failing grid drains lamps twice as fast. Recharge at blue markers.",
    act: "The last shift",
    goal: "patient tags",
    end: "Discharged",
    final:
      "Four names light up the admissions board. The machines go quiet. Outside, an ambulance pulls away from the long-abandoned hospital.",
    layout: "Follow the long triage corridor between the wards.",
    color: 0x7ce9ea,
    rooms:
      "Ward A|Surgery|Isolation|Pharmacy|Triage|Radiology|Ward B|Admissions|ICU|Morgue",
    items: "Ana’s band|Dev’s chart|Imani’s tag|Lea’s X-ray",
    notes: [
      "Ana was listed as discharged before she even arrived.",
      "Dev’s chart has the same pulse as Ana’s. Even the missing beat matches.",
      "Imani wrote that the surgeon kept their names in the cold room.",
      "Lea’s X-ray shows four metal tags inside a single heart.",
    ],
  },
  {
    title: "Briar Hill School",
    intro:
      "A class disappeared during morning roll call. Find their attendance slips and ring the dismissal bell before the teacher begins again.",
    rule: "Taking a slip rings the bell. The teacher hears its collector for 10 seconds.",
    act: "Absent without leave",
    goal: "roll slips",
    end: "Class dismissed",
    final:
      "The last bell rings. Wet footprints file past you in pairs. For the first time in forty years the register is full.",
    layout: "Circle the courtyard and climb the bell tower.",
    color: 0xffba71,
    rooms:
      "Class 4A|Auditorium|Class 4B|Canteen|Assembly|Staff room|Music|Entrance|Science|Bell tower",
    items: "Blue slip|Red slip|Gold slip|Black slip",
    notes: [
      "There were thirty chairs. Someone added a thirty-first name.",
      "The substitute never called the last name. She was afraid it might answer.",
      "One note on the piano rings at the same pitch as the bell.",
      "The thirty-first pupil signed the page in the head teacher’s handwriting.",
    ],
  },
  {
    title: "Larkspur Orphanage",
    intro:
      "The night nurse tucked four children into bed and woke to four empty cradles. Return their keepsakes in the order of the lullaby.",
    rule: "Follow the next room in your clue. A wrong keepsake wakes the nurse.",
    act: "A broken lullaby",
    goal: "keepsakes",
    end: "Morning light",
    final:
      "Four small hands wave from the upstairs window. As the music box runs down the night nurse finally falls asleep.",
    layout: "Take the nursery stairs to the attic.",
    color: 0xe3a5ff,
    rooms:
      "Bunk room|Nursery|Playroom|Kitchen|Day room|Laundry|Infirmary|Porch|Art room|Attic",
    items: "Rag doll|Wooden train|Tin soldier|Paper bird",
    notes: [
      "The doll’s pocket holds the first verse. Sleep through the night.",
      "A train runs in circles beneath a painted moon.",
      "The soldier guards a staircase that only appears after the last verse.",
      "The folded bird carries a drawing of a door in the ceiling.",
    ],
  },
  {
    title: "Vault 09 · Underground Asylum",
    intro:
      "An emergency broadcast repeats from a sealed ward beneath the city. Find four recordings and cut the signal at its source.",
    rule: "The watcher detects light across twice the distance. Switch off with F.",
    act: "Dead frequency",
    goal: "recordings",
    end: "Radio silence",
    final:
      "The broadcast ends in mid-sentence. The lift opens on a quiet street. Your radio clicks once, then stays silent.",
    layout: "Descend two flights to reach the transmitter.",
    color: 0xff6250,
    rooms:
      "Cell 01|Airlock|Cell 02|Generator|Junction|Control|Archive|Lift|Workshop|Transmitter",
    items: "Tape 01|Tape 02|Tape 03|Tape 04",
    notes: [
      "Static gives way to a warning. Keep the corridor dark.",
      "The recording mentions a watcher that can see through walls.",
      "The engineer wired the transmitter to a heartbeat.",
      "A familiar voice begs you to turn on the light. It is your own.",
    ],
  },
];
for (const site of sites)
  for (const k of ["rooms", "items"]) if (site[k]) site[k] = site[k].split("|");
