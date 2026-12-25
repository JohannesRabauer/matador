# Matador

A slapstick dodging game for one or two players on one device. **Red is wet paint**, and bulls charge whoever wears the most of it. You have no attack: you let bulls pass by a hair so that your paint sticks to them, and the other bulls then hunt the painted one. When they crash, the paint bursts over the floor and pays out. At the end the arena is your painting.

Play it: https://johannesrabauer.github.io/matador/

![Matador: a bull charges down its lane past a heap of crashed, paint-splashed bulls](docs/screenshots/play.webp)

<p align="center">
  <img src="docs/screenshots/menu.webp" height="200" alt="Start screen">
  <img src="docs/screenshots/two-players.webp" height="200" alt="Two players on one device">
  <img src="docs/screenshots/phone.webp" height="200" alt="On a phone, in German">
</p>

## How to play

- A **dashed line** means a bull is choosing you. When it turns into a **solid lane**, he will run exactly there. Step out of the lane, but stay inside the **dotted line**: only close passes move paint, and the closer, the more.
- A **star** marks a bull standing in that lane. Let the charging one graze you and they crash. Crashes you lure or hunt are multiplied and send both bulls off. Accidents pay little, and the bulls stay.
- The ring around everyone shows how much paint they wear. The four brackets mark the reddest one.
- Below the notch on the ring, bulls ignore you, but you earn nothing. Fetch paint from the bucket.
- The bar at the top is the **mood of the crowd**. Close passes and planned crashes fill it. A full bar starts a **fiesta**: fresh paint, double points, and a rose worth a life. Dawdling and wide dodges empty it. Then tomatoes fly (they are red), more gates open and the bulls grow impatient.
- A bull you dodged closely is baffled for a moment. One that missed you by a mile turns straight round.
- Now and then the crowd throws in **two presents, and you can take one**: a dummy that every bull charges, a cowbell that puts two bulls to sleep, a big brush that doubles your paint, or a cushion that softens the next hit.
- A new kind of bull arrives every 18 seconds: the quick **calf**, the **rubber bull** that bounces off a wall once, the **heavyweight** that ploughs on through a crash, the **bull with glasses** that finds you even when you are clean, and the **leaky bull** that spills paint along his lane. A **sleepyhead** just naps and is the perfect thing to crash into.
- Wet paint is slippery and makes whoever crosses it redder.

**Duel:** 90 seconds. Whoever painted the crashing bulls scores; a hit gives the rival 150 points. Brush past your rival to smear paint on them.
**Together:** one score, five shared lives, and bulls painted by both of you are worth more.

**Daily run:** the same arena for everybody, with a rule of the day: siesta, rubber day, rainy day, calves' day out, festival or big boys.

**Goals:** 24 for one player, three open at a time, each teaching one trick. They unlock four outfits that change how you play, each with its own best score. Another 8 for two players unlock the day rules for your own games. Your nine best paintings hang on the wall.

| | One player | Two players |
|---|---|---|
| Touch | drag anywhere | portrait: bottom and top half; landscape: left and right half |
| Keys | WASD or arrows | WASD and arrows |
| Mouse | follow the pointer | |

Esc or P pauses, R restarts, M mutes.

## Run and test

No build step and no dependencies, just Node 20 or newer for the tools.

```
npm start      # http://localhost:4172/matador/
npm test       # rules, balance and translations
npm run tune   # table of how bots of different skill fare
```

`public/` is what gets published. `public/js/rules.js` holds all rules without DOM access, with a seeded generator and a fixed 60 Hz step. `public/js/goals.js` holds the goals, unlocks and the daily run, `public/js/i18n.js` every text. `public/series.css` and `public/js/series.js` are shared by all ten paper games and stay unchanged, see `STYLE.md`. Findings from playing are in `PLAYTEST.md`. `?seed=5` in the address repeats an arena. On localhost, `(await import('/bots/browser.js')).drive('planner')` in the console lets a bot play the real page.

A push to `main` runs the tests and then publishes to GitHub Pages.

---

# Matador (Deutsch)

Ein Slapstick-Ausweichspiel für eine oder zwei Personen an einem Gerät. **Rot ist nasse Farbe**, und Stiere rennen auf den los, der am meisten davon trägt. Angreifen kannst du nicht: Du lässt die Stiere haarscharf vorbei, damit deine Farbe an ihnen kleben bleibt. Dann jagen die anderen den bemalten Stier. Krachen sie zusammen, spritzt die Farbe über den Boden und bringt Punkte. Am Ende ist die Arena dein Gemälde.

- **Gestrichelte Linie:** Ein Stier nimmt dich ins Visier. **Feste Bahn:** Genau dort rennt er lang. Geh aus der Bahn, aber bleib innerhalb der **Punktlinie**, denn nur knapp zählt.
- **Stern:** In dieser Bahn steht noch ein Stier. Lass den anderen knapp an dir vorbei, dann kracht es. Geplante Zusammenstöße zählen ein Vielfaches, und beide Stiere trotten ab. Unfälle bringen wenig, und die Stiere bleiben.
- Der Ring zeigt, wie viel Farbe jemand trägt. Die vier Klammern markieren den Rötesten.
- Mit wenig Farbe übersehen dich die Stiere, aber du verdienst nichts. Hol dir neue am Eimer.
- Der Balken oben zeigt die **Stimmung**. Knappe Pässe und geplantes Krachen füllen ihn. Ist er voll, gibt es eine **Fiesta**: frische Farbe, doppelte Punkte und eine Rose, die ein Leben bringt. Trödeln und weites Ausweichen leeren ihn. Dann fliegen Tomaten, und es kommen mehr Stiere.
- Alle 18 Sekunden kommt eine neue Art Stier, jede mit ihrer eigenen Macke.
- Ab und zu wirft das Publikum **zwei Geschenke** in die Arena, und du kannst nur eins nehmen: Attrappe, Kuhglocke, dicker Pinsel oder Kissen.
- In der **Tagesrunde** gilt jeden Tag eine andere Regel.
- Unter **Ziele** warten 24 Ziele, vier Kostüme, die das Spiel verändern, 8 Ziele zu zweit und deine neun besten Bilder.

**Steuerung:** Finger ziehen, Maus, WASD oder Pfeiltasten. Zu zweit: WASD und Pfeiltasten, oder jede Person zieht in ihrer Hälfte des Bildschirms. Esc oder P pausiert, R startet neu, M schaltet den Ton um.

**Starten und testen:** `npm start` öffnet den Server auf http://localhost:4172/matador/, `npm test` prüft Regeln, Balance und Übersetzungen.

## Licence / Lizenz

[MIT](LICENSE) © 2026 Johannes Rabauer
