# How maps are made

How a drawing becomes a map you can explore, what the app can and can't find, and how to check changes to it.

## The rules

- **The map comes only from the algorithm.** Nobody corrects the test maps by hand. A mistake stays visible until the algorithm is better, because the maps show how good it is.
- **It looks for three things: water, mountains and forests.** Whatever it doesn't recognize is left out. It doesn't guess, and it doesn't copy ink from the picture.
- **Rivers and roads are not traced yet.** They will come as real lines that can be named and pressed ([#39](https://github.com/Forbrig/fantasymaps/issues/39)).
- **The author has the last word.** In the editor, every suggestion can be added, skipped or fixed. An author can also add a region, which the app never suggests.

## From drawing to map

The work happens in the browser, in web workers, so the page doesn't freeze. `src/lib/editor/mapReader.ts` leads it.

### 1. Names

PP-OCR reads the names. A picture without names skips this step.

The names come in groups, such as cities, seas and forests, sorted by how they are written on the map. Names that were hard to read are on top, in a red box. The author can move a whole group at once ("All 83 names are: Cities"), remove a group that isn't names at all, or press the eye next to a name to move only that one. Undo brings everything back. Pointing at a group lights its names up on the map, and pressing a name on the map opens its group.

Sometimes two names are read as one, or half of another name comes along. The author can then drag the edges of the box around a name, move the whole box, or turn it with the round arrow when the text is tilted. When they let go, only what is inside the box is read again (`readInside` in `readNames.worker.ts`), and Undo brings the old name back. If nothing can be read there, the text stays and the author types it.

With "Add a missing name" the author draws a box around a name, and only what is inside it is read. When there is one line of text in the box, the box is fitted around that line, also when the text is tilted. If nothing can be read, the box stays where it was drawn. The author can change it, which reads it again, or type the name.

The circle next to a city can be read as the letter O. In "OWhite Harbor" it is stuck to the name, which no real word is, so it always goes (`withoutCircle` in `names.ts`). In "O Rosby" it only goes when the picture has a circle at that end, because "O" can be a word, as in the Portuguese "O Condado". A circle is as wide as it is high, and the letter O is narrower. Names that the author typed are never changed. Maps from before this are fixed when they are opened in the editor. On the painted Westeros this fixes 29 of 30 names.

Mapmakers write different things in different ways, and the app uses that. `nameStyle.ts` measures the letters of each name: their color, their height, and whether they lean over. `nameKinds.ts` then says what the name is, and gives it a rank from 1 (shows first) to 6:

| Lettering | What it is | Rank |
| --- | --- | --- |
| More than 2.5 times the usual height | Continent | 1 |
| More than 1.65 times | Kingdom | 2 |
| A bit bigger than usual | City | 3 |
| Blue | Water. Small names, mostly rivers, get 5 | 3 |
| Green | Forest | 4 |
| Black and slanted | Area or island | 4 |
| Words like "Mountains", "Hills" or "Mount", on a kingdom, an area or an unsorted name | Mountains. Big letters show earlier | 4 |
| Usual | Town | 5 |
| White on a sign, with words like "road" | Road. Its name stays hidden until roads are drawn ([#39](https://github.com/Forbrig/fantasymaps/issues/39)) | 6 |

Only a difference says something. When all names on a map look the same, only their size counts: big names are kingdoms, and the rest are "Other names". What the author chooses always goes first (`group` of a name). The first time something is moved or removed, the group of every name is written down (`keepGroups`), so removing the towns doesn't turn the cities into towns. The names of roads, cities and towns are never suggested for a shape, so mountains aren't called "Horn Hill" after a town. Maps from before this get their styles when they are opened in the editor.

### 2. Shapes

The app suggests five shapes at a time, the biggest first.

Faded, dark and yellowed pictures are evened out first (`evenLight.ts`): in every color, the darkest spots become black and the lightest ones white. A picture that already uses two thirds of the light in every color stays as it is. The names are still read from the real picture.

There are two kinds of pictures. `findShapes.ts` picks the way that fits.

**Painted maps** have a blue sea. The app counts a map as painted when 5% to 95% of it is blue. Colors say the most there, and no AI is needed (`findColors.ts`):

| Shape | How it is found |
| --- | --- |
| Sea and lakes | Blue |
| Forests | Green |
| Mountains | Land with soft shading. Flat land has one color, and on hills light and dark change all the time. Letters, roads, rivers and borders are left out first |

If a painted map has no green, or no shading, that kind is searched for in the ink instead.

Names, roads, rivers and borders are drawn over the ground and hide it. The app first marks those spots as covered, and then gives each one what is nearest to it. So a road doesn't cut a forest in two, and a name on the coast doesn't become land. Hills go on under a forest, so those two may lie on each other.

**Ink drawings** have no blue. There the app goes by patterns:

| Shape | How it is found | Where |
| --- | --- | --- |
| Open sea | The AI model MobileSAM is asked about quiet spots. The sea is big, reaches the edge of the picture and has coast lines around it | `findSea` in `mapReader.ts`, `openSea.ts` |
| Lakes | Closed groups of thin lines that don't touch the sea. MobileSAM then traces them again from close by | `findWater` in `findPatterns.ts` |
| Forests | Many small closed cells next to each other | `findPatterns.ts` |
| Mountains | Dense ink with solid strokes in it | `findPatterns.ts` |

Letters are dark ink too, so they are wiped from a copy of the picture first (`eraseNames.ts`). Only ink that lies fully inside the box of a name goes. A coast or a mountain that runs on outside of the box stays. A shape that is still almost only a name (80% or more) is not suggested. When the author moves the box of a name, the app looks over the map again.

It looks twice:

1. **The whole map**, 1400 pixels wide.
2. **The empty parts**, 2100 pixels wide: smaller forests and mountains, and mountains that stand alone, such as Erebor.

Then it says that nothing else was found. The author can still draw a box around a place, press it, or paint it with the brush.

When the author presses a place, MobileSAM makes up to three guesses: small, medium and large. The app starts with the one the model is most sure of. "Try again" shows the model an enlarged part of the map around that spot, first a quarter of the map and then half of it (`traceCloser`), and skips a result that is the same as before. "Go back" returns to the shape before the last try.

A box works better than a press, because it also says how big the place is. MobileSAM gets the corners of the box and makes up to four guesses. "Try again" then looks at the box enlarged, with some room around it. A box can be drawn on top of another shape, for a forest inside a region. When nothing is found, or after a cancel, the author can draw another box right away.

The brush changes a shape only where it touches it (`combine.ts`). All other points stay exactly where they were, so painting in one place never makes an edge worse somewhere else.

### 3. Finish

The author gives the map a title and saves it.

## How the map is drawn

The finished map is drawn from its shapes and places. The picture is only shown when a reader asks for it.

- `src/lib/drawnMap.ts` sets the colors and layers, and spreads the trees and mountains over their shapes. Trees stand in front of mountains.
- `src/lib/waves.ts` draws the coast with soft corners, and two lines in the water.
- The lines in the water go through the points that are equally far from the coast. Moving the coast sideways is simpler, but then the lines cross themselves in corners and bays, and look thicker there.
- `src/lib/placesWithRoom.ts` decides which names show. The most important ones get their room first. A town without room keeps a small dot, and an area shows nothing. Zooming in makes room for more. The place that a reader opened always has its name. The preview in the editor follows the same rules.
- The colors are the same in the light and the dark theme.

## Where maps are kept

- **Maps made by an author** stay in that browser, in IndexedDB. Pictures are too big for local storage. The author can delete one on the home screen. Clearing the site's data deletes them all.
- **Export and import** use one `.map.json` file with everything in it, also the picture. An imported map is always a new one, so it never replaces another. The code is in `src/lib/editor/mapFile.ts`.
- **The two test maps** are in `src/data/maps/`. The shapes are in the `.drawing.json` files, as the app found them. The lore of the places is written by hand. The places of Westeros are where the app read their names. Its kingdoms have no borders, because the app can't find those.

## Checking a change to the algorithm

The tests use small made-up drawings and ready answers instead of the AI model, so they can't tell whether a real map looks right. The score can. It runs on your own computer, takes about half a minute and sends nothing anywhere:

```bash
npm run score
```

It traces six pictures at the same time: Middle-earth, Westeros as an ink drawing, Westeros as a painted map, and Middle-earth with big names written straight over the drawing (`writeNames.ts`). The last two are also there as a yellowed and a faded picture. It uses the real algorithm, takes every suggestion, and compares the result with what is really on the picture. Everything goes from 0 to 100:

- **Found**: how much of what is on the picture was traced.
- **Right**: how much of what was traced is really there.
- **Whole**: whether each place came out in one piece. A road through a forest hardly takes any of it away, but does cut it in two. It is not part of the score.
- **Score**: found and right together. It is only high when both are high.
- **Total**: the average of water, mountains and forests. Islands count half.
- **Change**: the difference with the last saved score.

Under each table are the places that are missing or made up, in pixels of the picture. When a change is good, keep its score to compare with later:

```bash
npm run score:save
```

A rule that helps one map can break the other, so look at all of them. Then look at the map itself too: the score doesn't see whether it is pretty.

Good to know:

- What is really on the pictures is marked by hand in `tests/score/answers/`. Those marks are only for scoring, and never become part of a map. If a mark is wrong, fix it there.
- The coast of the painted Westeros comes from the flat blue of its sea, and was corrected by hand where names lie over it. Its forests and hills are marked by hand. Hills have soft edges there, so those marks are rough.
- An edge may be about 15 pixels off on Middle-earth, 12 on the ink Westeros and 6 on the painted one, before it costs points. The marks are not more exact than that.
- The app shrinks pictures with the browser, and the score does it in Node. Tiny shapes can come out differently.

`tests/unit/maps.test.ts` checks the saved Middle-earth map: it has only the three kinds of shapes, some well-known places are there, and the sea has no fake islands.

### What tells things apart

These rules are in `findPatterns.ts`, and each one has a test:

- **Mountains** have several thick spots of ink. One long thick bar is a wide river or a wall. Only thin lines are a marsh or a river mouth.
- **A mountain that stands alone** is narrow at the top and wide at the foot. The dot of a city is round.
- **A wood** has many small closed cells, also when it is tiny.
- **An island** has a coast as bold as the mainland's. A gap between waves has only thin lines around it.
- **A coast line** runs along the water. A ridge that only touches the water with one end is land.

## Known mistakes

| Score on 29 December 2026 | Last commit before | Now |
| --- | --- | --- |
| Middle-earth | 81 | 83 |
| Westeros | 82 | 91 |
| Middle-earth, with names over it | not measured | 78 |
| Westeros, painted | 93 | 96 |
| Westeros, painted, yellowed | not measured | 65 |
| Middle-earth, with names, faded | not measured | 77 |

Middle-earth, traced on 29 December 2026: 30 mountain areas, 10 forests and 3 waters.

- Two tiny islands are not found: one in the mouth of the Anduin, where the wave lines are packed right up against it, and one off the north-west coast.
- The small lake north of the Shire is not found. It is smaller than the smallest lake the app looks for.
- The small wood near Weathertop is drawn a little too far east, over the town next to it.

Westeros, traced on the same day: all 5 woods are found, and the Wall is no longer taken for mountains. Dragonstone is in the wrong place, because its name covers part of the island. The dots of The Wall and King's Landing are taken for small mountains. A strip of coast at the top edge still becomes mountains, and the few mountains near Casterly Rock are not found.

The Westeros in the score is an ink drawing (`drawing.jpg`), kept only for that. Since 29 December 2026 the app shows another Westeros, a painted map. Before colors were used, the app found about 150 mountains on it, nearly all of them names, and no water or woods. Now it finds the sea, the woods and the hills in 27 shapes.

Still wrong on the painted map: rivers are left out, some pale water is missed, and small holes stay next to a few signs with names of roads. Where a very big name covers the edge of a forest, the edge is a guess. Small islands with a name over them lose a part. Without the names, the letters in the sea become islands: the islands then score a lot lower (77 when it was tried, and 94 with names).

## Tried and decided

- **A third search for "any other marks"** was removed. On both test maps it found only things it couldn't name.
- **Looking for missed shapes where a name says there is one** was tested on three maps, and left out. On the painted Westeros, 13 names had no shape under them, and all 13 were rivers or branches of them. Adding what the app traced there took the score from 96 to 83. On the ink Westeros no name helped. On Middle-earth with names, two mountains were found again (78 to 79), but only after their names were marked as mountains by hand. Most of the missed places there have no name near them.
- **Evening out the light and color of a picture** (29 December 2026): the test maps were also faded, darkened and given a warm tint, because real maps come like that. Over those nine pictures the average score went from 66 to 84. The painted Westeros with a warm tint went from 0 to 65, but its forests are still mostly missed. At first every picture was evened out, and Middle-earth with names lost 3 points. Now pictures with enough light are left alone, and the normal maps score the same as before. Stains and uneven light were not tested. A painted map in one color, such as sepia, can't be read: it scores 1.
- **Drawing a box around a place** (29 December 2026): measured with the app's own code on 90 marked places. On average the traced shape covers the real place for 30 out of 100 when pressed, 69 with a box, and 73 with the better one of the box and "Try again". A plain oval in the box already gets 61, so the AI model adds 8 to that. The boxes were up to 8% off, like a box drawn by hand. Pressing stays, because it is quicker for a place with a clear edge.
- **Other ideas that didn't help** (29 December 2026): tracing the found shapes again with a box around each (the same or up to 4 lower, and 1 higher on one map), searching for more of the same texture (the same or lower), searching at a smaller or bigger size (lower on every map), wiping the letters before tracing a pressed place (hardly any difference), and tracing a pressed or boxed place by its color (better than pressing on the painted map only, and no better than a box).
- **Tracing every edge again from close by** was tested on 75 shapes. 19 got better, 34 stayed the same, and nearly all of the other 22 got worse. The good ones cover at least 60% of the same area as the first edge, so the app could keep only those. Not built yet.
- **A "try again" button for the edges of suggestions** was left out. The same shape gives the same edge every time, and the brush is there for the rest. A place that the author pressed does have one, because looking closer gives a new shape there.
- **Which guess to start with** when the author presses a place was measured on 23 marked places (0 to 100, how well it covers the real place):

  | | Medium guess (before) | Most sure (now) | After one closer look |
  | --- | --- | --- | --- |
  | Westeros, woods | 27 | 90 | 89 |
  | Westeros, mountains | 51 | 45 | 19 |
  | Middle-earth, woods | 32 | 52 | 52 |
  | Middle-earth, mountains | 26 | 40 | 64 |
  | Middle-earth, one lake | 4 | 88 | 91 |

  Looking even closer, at an eighth of the map, hardly ever gave anything better.
- **Wiping names** (29 December 2026): with big names over Middle-earth, the total went from 70 to 78. Nearly all of that came from the 80% rule, which was 45% before and threw away real mountains and woods with a name on them. The wiping keeps letters from becoming shapes, but adds little to the score. Westeros went from 92 to 91: more islands are right, but two dots of cities became mountains.
- **A rule to leave out the dot of a city that sits on a line** was tried and taken back. It didn't fix those two dots, and it hid a real mountain.
- **Filling gaps in the sea that have some ink in them** was tried and taken back, because it removed a real island of Westeros. Only nearly empty gaps are filled.
