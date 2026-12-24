# Matador

A slapstick dodging game for one or two players on one device. **Red is wet paint**, and bulls charge whoever wears the most of it. You have no attack: you let bulls pass by a hair so that your paint sticks to them, and the other bulls then hunt the painted one. When they crash, the paint bursts over the floor and pays out. At the end the arena is your painting.

Play it: https://johannesrabauer.github.io/matador/

## How to play

- A **dashed line** means a bull is choosing you. When it turns into a **solid lane**, he will run exactly there. Step out of the lane, but stay inside the **dotted line**: only close passes move paint, and the closer, the more.
- A **star** marks a bull standing in that lane. Let the charging one graze you and they crash. Crashes you lure or hunt are multiplied, accidents pay half.
- The ring around everyone shows how much paint they wear. The four brackets mark the reddest one.
- Below the notch on the ring, bulls ignore you, but you earn nothing. Fetch paint from the bucket. If you dawdle, the crowd throws tomatoes, and tomatoes are red.
- Wet paint is slippery and makes whoever crosses it redder.

**Duel:** 90 seconds. Whoever painted the crashing bulls scores; a hit gives the rival 50 points. Brush past your rival to smear paint on them.
**Together:** one score, five shared lives, and bulls painted by both of you are worth more.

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

`public/` is what gets published. `public/js/rules.js` holds all rules without DOM access, with a seeded generator and a fixed 60 Hz step. `public/js/i18n.js` holds every text. `?seed=5` in the address repeats an arena. On localhost, `(await import('/bots/browser.js')).drive('planner')` in the console lets a bot play the real page.

A push to `main` runs the tests and then publishes to GitHub Pages.

---

# Matador (Deutsch)

Ein Slapstick-Ausweichspiel für eine oder zwei Personen an einem Gerät. **Rot ist nasse Farbe**, und Stiere rennen auf den los, der am meisten davon trägt. Angreifen kannst du nicht: Du lässt die Stiere haarscharf vorbei, damit deine Farbe an ihnen kleben bleibt. Dann jagen die anderen den bemalten Stier. Krachen sie zusammen, spritzt die Farbe über den Boden und bringt Punkte. Am Ende ist die Arena dein Gemälde.

- **Gestrichelte Linie:** Ein Stier nimmt dich ins Visier. **Feste Bahn:** Genau dort rennt er lang. Geh aus der Bahn, aber bleib innerhalb der **Punktlinie**, denn nur knapp zählt.
- **Stern:** In dieser Bahn steht noch ein Stier. Lass den anderen knapp an dir vorbei, dann kracht es. Geplante Zusammenstöße zählen ein Vielfaches, Glückstreffer nur halb.
- Der Ring zeigt, wie viel Farbe jemand trägt. Die vier Klammern markieren den Rötesten.
- Mit wenig Farbe übersehen dich die Stiere, aber du verdienst nichts. Hol dir neue am Eimer. Trödelst du, wirft das Publikum Tomaten.

**Steuerung:** Finger ziehen, Maus, WASD oder Pfeiltasten. Zu zweit: WASD und Pfeiltasten, oder jede Person zieht in ihrer Hälfte des Bildschirms. Esc oder P pausiert, R startet neu, M schaltet den Ton um.

**Starten und testen:** `npm start` öffnet den Server auf http://localhost:4172/matador/, `npm test` prüft Regeln, Balance und Übersetzungen.
