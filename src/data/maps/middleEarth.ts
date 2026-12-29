import type { Drawing, WorldMap } from "@/types/worldMap";
import drawing from "./middle-earth.drawing.json";

export const middleEarth: WorldMap = {
  id: "middle-earth",
  title: "Middle-earth",
  book: "The Lord of the Rings",
  picture: "/maps/middle-earth/map.jpg",
  minimap: "/maps/middle-earth/card.jpg",
  width: 3525,
  height: 2475,
  drawing: drawing as unknown as Drawing,
  places: [
  // ─── Regions (always visible) ───
  {
    id: "1",
    name: "Rivendell",
    lng: -2.74,
    lat: 50.16,
    category: "city",
    loreSummary: "Hidden valley of the Elves, founded by Elrond in the Second Age.",
    loreBody: `**Rivendell** (also called *Imladris* in Sindarin) is an Elven settlement in the valley of the River Bruinen. Founded by **Elrond Half-elven** in the year 1697 of the Second Age, it served as a refuge for the Elves and a meeting place for the Wise.

Key features:
- The Last Homely House east of the Sea
- Library of ancient scrolls and lore
- Ford of Bruinen, protected by Elrond's magic`,
    population: 4000,
    foundedYear: -1697,
    tags: ["elves", "refuge", "second-age"],
  },
  {
    id: "2",
    name: "The Shire",
    lng: -77.14,
    lat: 44.1,
    category: "region",
    loreSummary: "Peaceful homeland of the Hobbits, divided into four Farthings.",
    loreBody: `**The Shire** is a fertile region in the northwest of Middle Earth, home to the **Hobbits** since the year 1601 of the Third Age. It is divided into four *Farthings*: North, South, East, and West.

The Shire is known for its green rolling hills, cozy hobbit-holes, and a love of good food, ale, and pipe-weed. Its largest town is **Hobbiton**, and its chief settlement is **Michel Delving**.`,
    population: 300000,
    foundedYear: 1601,
    tags: ["hobbits", "peaceful", "third-age"],
  },
  {
    id: "3",
    name: "Mount Doom",
    lng: 68.14,
    lat: -38.11,
    category: "landmark",
    loreSummary: "The volcano where the One Ring was forged and must be destroyed.",
    loreBody: `**Mount Doom** (Orodruin in Sindarin, Amon Amarth in Westron) is a volcano in the heart of **Mordor**. It is the only place where the **One Ring** can be unmade — the fires that forged it are the only fires hot enough to destroy it.

Sauron chose this location for his forge because the mountain's heat came from the same deep fires of the earth that he tapped for his dark craft.`,
    tags: ["mordor", "volcano", "one-ring", "sauron"],
  },
  {
    id: "4",
    name: "Isengard",
    lng: -19.8,
    lat: -9.85,
    category: "city",
    loreSummary: "Fortress of Saruman, built by the Númenóreans in the Second Age.",
    loreBody: `**Isengard** is a fortress at the southern end of the Misty Mountains, built by the **Númenóreans** in the early Third Age. At its center stands **Orthanc**, a tower of indestructible black stone.

Originally a guard post against aggression from the East, it was later granted to the wizard **Saruman** by the Steward of Gondor. Under Saruman's rule, Isengard became a center of industry and war-making.`,
    foundedYear: -3320,
    tags: ["saruman", "fortress", "númenor"],
  },
  {
    id: "5",
    name: "Hobbiton",
    lng: -77.14,
    lat: 47.72,
    category: "village",
    loreSummary: "Home of Bilbo and Frodo Baggins, in the heart of the Shire.",
    loreBody: `**Hobbiton** is a village in the Westfarthing of the Shire, on the banks of **The Water**. It is the home of **Bilbo Baggins** and later his heir **Frodo Baggins**, whose home at **Bag End** is carved into The Hill.

The village includes the famous *Green Dragon Inn* and the mill run by Sandyman. After the War of the Ring, Samwise Gamgee became Mayor of Hobbiton for seven terms.`,
    population: 1500,
    tags: ["hobbits", "bag-end", "shire"],
  },
  {
    id: "6",
    name: "Bree",
    lng: -57.34,
    lat: 47.85,
    category: "town",
    loreSummary: "Crossroads town where Hobbits and Men meet, home of the Prancing Pony.",
    loreBody: `**Bree** is the chief settlement of the Bree-land, at the crossing of the North Road and the East Road. It is one of the few places where **Hobbits** and **Men** live side by side.

The **Prancing Pony** inn, run by **Barliman Butterbur**, is a famous gathering place for travelers. It was here that **Frodo Baggins** first met **Aragorn** (then known as Strider) on the night of September 29, 3018.`,
    population: 2000,
    tags: ["crossroads", "prancing-pony", "strider"],
  },
  // ─── Additional places for Phase 2 ───
  {
    id: "7",
    name: "Minas Tirith",
    lng: 45.0,
    lat: -45.02,
    category: "city",
    loreSummary: "The White City, capital of Gondor, built into the mountainside.",
    loreBody: `**Minas Tirith** (Sindarin for "Tower of Guard") is the capital of **Gondor**, a seven-tiered city built into the side of **Mount Mindolluin**. Each tier is surrounded by its own wall, and at the summit stands the Citadel with the White Tree of Gondor.

Originally called Minas Anor, it was renamed Minas Tirith after the fall of Minas Ithil to the Nazgûl. It withstood the siege of Sauron's forces during the War of the Ring.`,
    population: 50000,
    foundedYear: -3320,
    tags: ["gondor", "capital", "white-city"],
  },
  {
    id: "8",
    name: "Edoras",
    lng: 3.09,
    lat: -33.95,
    category: "city",
    loreSummary: "Capital of Rohan, home of the Golden Hall of Meduseld.",
    loreBody: `**Edoras** is the capital of **Rohan**, the kingdom of the Horse-lords. At its center stands **Meduseld**, the Golden Hall, built by **Brego** son of **Eorl** in the year 2569 of the Third Age.

The city sits atop a green hill, surrounded by a wall and a thorn hedge. It is here that Gandalf the Grey healed King Théoden from the influence of Saruman's spy, Gríma Wormtongue.`,
    population: 12000,
    foundedYear: 2569,
    tags: ["rohan", "horse-lords", "golden-hall"],
  },
  {
    id: "9",
    name: "Lothlórien",
    lng: 6.43,
    lat: 20.26,
    category: "region",
    loreSummary: "The Golden Wood, realm of Galadriel and Celeborn.",
    loreBody: `**Lothlórien** (often simply **Lórien**) is an Elven realm east of the Misty Mountains, ruled by **Galadriel** and **Celeborn**. It is the most beautiful of all Elven lands remaining in Middle Earth at the end of the Third Age.

The forest is filled with **mallorn** trees with silver bark and golden leaves. The Galadhrim, the Elves of Lórien, dwell in flets (tree-platforms) high in the branches.`,
    population: 5000,
    tags: ["elves", "galadriel", "golden-wood"],
  },
  {
    id: "10",
    name: "Moria",
    lng: -5.66,
    lat: 29.35,
    category: "dungeon",
    loreSummary: "The Black Chasm, ancient Dwarven kingdom of Khazad-dûm.",
    loreBody: `**Moria**, also known as **Khazad-dûm**, is the greatest of all Dwarven kingdoms, carved beneath the Misty Mountains. Founded by **Durin** the Deathless in the First Age, it was the source of **mithril**, the most precious of all metals.

In the year 1980 of the Third Age, the Dwarves delved too deep and awoke a **Balrog**, a demon of the Elder Days. The Balrog slew King Durin VI, and the Dwarves abandoned Moria. It was here that Gandalf fell battling the Balrog during the Fellowship's passage.`,
    tags: ["dwarves", "balrog", "mithril", "khazad-dum"],
  },
  {
    id: "11",
    name: "Weathertop",
    lng: -42.43,
    lat: 48.87,
    category: "landmark",
    loreSummary: "Ancient watchtower where the Witch-king stabbed Frodo.",
    loreBody: `**Weathertop** (Sindarin: **Amon Sûl**) is a hill in the Weather Hills, once the site of a great watchtower of Arnor. The tower was destroyed in the wars with Angmar, but the hilltop remained a landmark.

It was here, on October 6, 3018, that the Witch-king of Angmar stabbed Frodo with a Morgul-blade. The wound never fully healed and troubled Frodo for the rest of his life.`,
    tags: ["arnor", "witch-king", "watchtower"],
  },
  {
    id: "12",
    name: "Osgiliath",
    lng: 48.6,
    lat: -43.36,
    category: "ruin",
    loreSummary: "Ancient capital of Gondor, destroyed in the wars with Mordor.",
    loreBody: `**Osgiliath** (Sindarin for "Citadel of the Stars") was the ancient capital of **Gondor**, built on both banks of the River Anduin. It was the greatest city of Middle Earth in the early Third Age, but was ruined in the Kin-strife (T.A. 1437) and further destroyed by the Plague (T.A. 1636).

By the War of the Ring, only ruins remained, contested between Gondor and Mordor. The city's most famous feature was the Dome of Stars, which housed the **Palantír** of Osgiliath, lost in the river during the Kin-strife.`,
    foundedYear: -3320,
    tags: ["gondor", "ruins", "anduin", "palantir"],
  },
  {
    id: "13",
    name: "Fangorn Forest",
    lng: -1.8,
    lat: 0.39,
    category: "region",
    loreSummary: "Ancient forest home of the Ents and their shepherd Treebeard.",
    loreBody: `**Fangorn Forest** is the last remnant of the great forests of the Elder Days. It is home to **Treebeard** (Fangorn in Elvish), the oldest of the **Ents** — tree-herders who guarded the forests since the First Age.

The forest is dense and dark, and travelers who enter often become lost. It was here that Merry and Pippin met Treebeard, who then led the Ents to attack Isengard and destroy Saruman's war works.`,
    tags: ["ents", "treebeard", "ancient-forest"],
  },
  {
    id: "14",
    name: "Helm's Deep",
    lng: -12.86,
    lat: -22.89,
    category: "landmark",
    loreSummary: "Impregnable fortress in the White Mountains where the Rohirrim made their stand.",
    loreBody: `**Helm's Deep** is a fortified gorge in the White Mountains, named after **Helm Hammerhand**, the ninth King of Rohan, who took refuge there during the Long Winter of T.A. 2758.

The fortress includes the **Hornburg**, a great tower, and the Deeping Wall. During the War of the Ring, King Théoden and his forces, aided by Gandalf and the Huorns of Fangorn, defeated Saruman's army of Uruk-hai here in the Battle of the Hornburg.`,
    tags: ["rohan", "fortress", "hornburg"],
  },
  {
    id: "15",
    name: "Cirith Ungol",
    lng: 57.86,
    lat: -41.65,
    category: "ruin",
    loreSummary: "Mountain pass into Mordor, guarded by the spider Shelob.",
    loreBody: `**Cirith Ungol** (Sindarin for "Spider's Cleft") is a high pass through the Mountains of Shadow, the western border of Mordor. It was guarded by the Tower of Cirith Ungol, built by Gondor after the fall of Sauron in the Second Age to watch for his return.

The pass is also the lair of **Shelob**, the last child of **Ungoliant**, a great spider of the Elder Days. It was here that Gollum led Frodo and Sam, hoping to take the Ring after Shelob killed them. Sam, however, wounded Shelob with the Elven-blade Sting and the Phial of Galadriel.`,
    tags: ["mordor", "shelob", "spider", "pass"],
  },
  {
    id: "16",
    name: "Bywater",
    lng: -73.54,
    lat: 46.63,
    category: "village",
    loreSummary: "Hobbit village near Hobbiton, site of the Battle of Bywater.",
    loreBody: `**Bywater** is a Hobbit village in the Westfarthing of the Shire, just south of Hobbiton on the Bywater Road. It is built around **Bywater Pool**, a small lake on the stream known as The Water.

On November 3, 3019, the Battle of Bywater took place here — the last battle of the War of the Ring. A band of Hobbits led by Frodo, Sam, Merry, and Pippin defeated a force of ruffians who had taken over the Shire under the direction of Saruman (Sharkey).`,
    population: 800,
    tags: ["hobbits", "shire", "battle-of-bywater"],
  },
  {
    id: "17",
    name: "Minas Morgul",
    lng: 54.26,
    lat: -43.92,
    category: "ruin",
    loreSummary: "Former Gondorian city, now the dread fortress of the Nazgûl.",
    loreBody: `**Minas Morgul** (Sindarin for "Tower of Sorcery") was originally **Minas Ithil** ("Tower of the Moon"), the twin city of Minas Tirith. It was built by Isildur in the Second Age and held one of the seven Palantíri.

In T.A. 2002, after a two-year siege, the city fell to the **Nazgûl** and was renamed Minas Morgul. It became the dread fortress of the Witch-king, emitting a sickly white light. Frodo and Sam passed close by it on their way to Cirith Ungol, and Frodo felt the Ring pull strongly toward it.`,
    foundedYear: -3320,
    tags: ["nazgul", "witch-king", "mordor", "palantir"],
  },
  {
    id: "18",
    name: "Caradhras",
    lng: -4.11,
    lat: 35.21,
    category: "mountain",
    loreSummary: "The Redhorn, tallest peak of the Misty Mountains, treacherous in winter.",
    loreBody: `**Caradhras** (Sindarin for "Redhorn"), also called the **Barazinbar** by the Dwarves, is the tallest of the three Mountains of Moria. Its peak is perpetually snow-capped and its slopes are treacherous.

The Fellowship of the Ring attempted to cross the **Redhorn Pass** in winter, but was driven back by a snowstorm — possibly sent by Saruman, or by the mountain itself (which the Dwarves believed was sentient and malicious). They were forced to take the road through Moria instead.`,
    tags: ["misty-mountains", "mountain", "redhorn"],
  },
  {
    id: "19",
    name: "Anduin",
    lng: 30.0,
    lat: 0.0,
    category: "river",
    loreSummary: "The Great River of Middle Earth, longest in the known world.",
    loreBody: `**Anduin** (Sindarin for "Long River"), also called the Great River, is the longest river in Middle Earth. It flows south from the Grey Mountains, through Lothlórien, past Rauros Falls, and finally into the Bay of Belfalas at Pelargir.

The river is the great highway of Middle Earth, but it is dangerous — the **Argonath** pillars mark the northern boundary of Gondor, and south of them the river passes through the marshes of Nindalf and the rapids of Sarn Gebir. It was on Anduin that the Fellowship traveled by boat from Lórien to Amon Hen.`,
    tags: ["great-river", "gondor", "lorien"],
  },
  {
    id: "20",
    name: "Dale",
    lng: 55.29,
    lat: 60.14,
    category: "town",
    loreSummary: "City of Men near the Lonely Mountain, rebuilt after Smaug's fall.",
    loreBody: `**Dale** is a city of Men in the north of Middle Earth, at the foot of the **Lonely Mountain** (Erebor). Founded before the coming of the dragon **Smaug**, it was destroyed when Smaug drove the Dwarves from Erebor in T.A. 2770.

After Smaug was slain by **Bard the Bowman** (a descendant of Dale's ancient kings), Dale was rebuilt and became the capital of the kingdom of Dale. Bard's descendant, **Brand**, ruled Dale during the War of the Ring and fell defending it against Sauron's Easterling allies.`,
    population: 8000,
    tags: ["erebor", "bard", "lonely-mountain"],
  },
  {
    id: "21",
    name: "Erebor",
    lng: 54.26,
    lat: 62.24,
    category: "landmark",
    loreSummary: "The Lonely Mountain, great Dwarven kingdom and treasure hoard of Thrór.",
    loreBody: `**Erebor**, the **Lonely Mountain**, is a great mountain in the northeast of Middle Earth. In T.A. 1999, **Thrór** led his people back to Erebor and re-established the Kingdom under the Mountain after the fall of Khazad-dûm.

In T.A. 2770, the dragon **Smaug** attacked, killing or driving out the Dwarves and claiming their treasure hoard (which included the **Arkenstone**). The dragon was slain by Bard in T.A. 2941, as told in *The Hobbit*, and the Dwarves reclaimed their kingdom.`,
    tags: ["dwarves", "smaug", "arkenstone", "lonely-mountain"],
  },
  {
    id: "22",
    name: "Mirkwood",
    lng: 41.14,
    lat: 44.1,
    category: "region",
    loreSummary: "Vast dark forest, once Greenwood the Great, corrupted by Sauron.",
    loreBody: `**Mirkwood** (formerly **Greenwood the Great**) is a vast forest in the east of Middle Earth. After Sauron established his fortress of **Dol Guldur** on its southern hill in the Third Age, the forest became dark and perilous — filled with giant spiders, Orcs, and fell creatures.

The Woodland Realm of the Silvan Elves, ruled by **Thranduil** (father of Legolas), lay in the northern part of the forest, which was less corrupted. After Sauron's fall, the forest was cleansed and renamed **Eryn Lasgalen** (Wood of Greenleaves).`,
    tags: ["forest", "sauron", "dol-guldur", "woodland-realm"],
  },
  {
    id: "23",
    name: "Dol Guldur",
    lng: 27.77,
    lat: 21.22,
    category: "dungeon",
    loreSummary: "Sauron's fortress in Mirkwood, known as the Hill of Sorcery.",
    loreBody: `**Dol Guldur** (Sindarin for "Hill of Dark Sorcery") is a fortress on **Amon Lanc**, the highest hill in southern Mirkwood. Sauron, in disguise as the "Necromancer", established it around T.A. 1050 and used it as his base for nearly two thousand years.

In T.A. 2941, the White Council (Galadriel, Saruman, Elrond, Gandalf, and Radagast) drove Sauron from Dol Guldur, but he had already prepared his return to Mordor. After Sauron's final fall, the elves of Lórien destroyed Dol Guldur completely.`,
    tags: ["sauron", "necromancer", "mirkwood", "fortress"],
  },
  {
    id: "24",
    name: "Gondor",
    lng: 10.29,
    lat: -50.87,
    category: "region",
    loreSummary: "The southern kingdom of Men, guarding the West against Mordor.",
    loreBody: `**Gondor** is the great southern kingdom of the Dúnedain, founded by **Isildur** and **Anárion**, the sons of Elendil. Its capital is **Minas Tirith**, at the eastern end of the White Mountains.

The line of kings ended in T.A. 2050, and the **Stewards** ruled in their place until Aragorn was crowned after the War of the Ring.`,
    foundedYear: -3320,
    tags: ["men", "dunedain", "stewards"],
  },
  {
    id: "25",
    name: "Rohan",
    lng: 15.94,
    lat: -20.27,
    category: "region",
    loreSummary: "Grassland kingdom of the Horse-lords, allies of Gondor.",
    loreBody: `**Rohan** is a kingdom of wide green plains between the Misty Mountains and the **Anduin**. Its people, the **Rohirrim**, are famous for their horses. Their capital is **Edoras**.

The land was a gift from Gondor to **Eorl the Young**, who rode to its aid in battle in T.A. 2510.`,
    foundedYear: 2510,
    tags: ["men", "rohirrim", "horse-lords"],
  },
  {
    id: "26",
    name: "Mordor",
    lng: 99.0,
    lat: -49.22,
    category: "region",
    loreSummary: "The land of Sauron, closed in by mountains on three sides.",
    loreBody: `**Mordor** is a dry, dark land in the south-east, walled by the **Ash Mountains** in the north and the **Mountains of Shadow** in the west and south. **Sauron** made it his stronghold in the Second Age.

**Mount Doom**, where the One Ring was forged, stands on the plateau of **Gorgoroth**. **Frodo** and **Sam** crossed it to destroy the Ring.`,
    tags: ["sauron", "one-ring", "shadow"],
  },
],
  regions: [
  {
    name: "The Shire",
    coordinates: [
      [-89.49, 46.99],
      [-85.37, 51.35],
      [-78.43, 52.61],
      [-72.51, 50.7],
      [-70.97, 48.71],
      [-70.71, 45.38],
      [-68.91, 43.55],
      [-73.29, 40.68],
      [-81.0, 41.27],
      [-87.43, 43.73],
    ],
  },
  {
    name: "Mordor",
    coordinates: [
      [52.71, -26.17],
      [61.71, -25.24],
      [70.71, -29.58],
      [92.57, -29.58],
      [110.57, -26.86],
      [135.77, -26.4],
      [141.43, -41.65],
      [144.51, -54.0],
      [128.57, -57.34],
      [118.29, -63.3],
      [97.71, -66.15],
      [59.14, -65.53],
      [55.29, -56.63],
      [52.71, -45.38],
    ],
  },
  {
    name: "Gondor",
    coordinates: [
      [-15.43, -35.64],
      [5.14, -39.7],
      [25.71, -42.04],
      [45.77, -43.55],
      [50.91, -42.04],
      [52.2, -56.63],
      [48.86, -60.01],
      [33.43, -61.28],
      [19.29, -58.7],
      [9.0, -58.7],
      [0.0, -60.64],
      [-7.71, -52.94],
      [-25.71, -51.35],
      [-39.86, -54.91],
      [-51.43, -58.02],
      [-77.14, -58.7],
      [-64.29, -49.72],
      [-46.29, -35.64],
      [-30.86, -37.7],
    ],
  },
  {
    name: "Rohan",
    coordinates: [
      [-17.49, -11.12],
      [-11.57, -10.36],
      [3.86, -9.35],
      [9.0, -3.47],
      [24.43, 0.39],
      [28.8, -4.75],
      [28.8, -19.79],
      [30.34, -28.0],
      [25.71, -33.09],
      [19.29, -38.71],
      [5.14, -35.64],
      [-5.14, -29.13],
      [-15.43, -21.71],
      [-20.06, -17.35],
    ],
  },
  {
    name: "Mirkwood",
    coordinates: [
      [18.51, 62.24],
      [23.14, 64.55],
      [43.71, 63.98],
      [47.57, 60.4],
      [57.86, 54.15],
      [56.06, 44.1],
      [54.51, 37.29],
      [45.0, 36.67],
      [45.0, 32.01],
      [57.86, 28.68],
      [54.0, 19.29],
      [38.57, 12.37],
      [25.71, 16.85],
      [21.86, 21.71],
      [30.86, 29.35],
      [31.37, 35.21],
      [27.77, 44.1],
      [24.43, 50.7],
      [24.94, 53.39],
      [20.06, 57.75],
    ],
  },
  {
    name: "Lothlórien",
    coordinates: [
      [1.54, 22.42],
      [4.63, 23.37],
      [10.8, 22.18],
      [11.31, 18.08],
      [9.77, 15.61],
      [1.54, 17.09],
    ],
  },
  {
    name: "Fangorn Forest",
    coordinates: [
      [-9.26, 9.34],
      [3.86, 6.28],
      [5.4, 0.39],
      [4.63, -6.04],
      [0.0, -9.09],
      [-11.57, -9.09],
      [-12.34, -6.8],
      [-8.49, -2.19],
    ],
  },
],
};
