# Playtests, 24 December 2026

## Third round: one series

Played in headless Chrome with real mouse, key and touch input: solo, duel and together, in German and English, at 360x640, 390x844, 844x390, 768x1024, 1024x768 and 1440x900, partly with reduced motion. No human has played it yet.

| Found | Changed |
|---|---|
| Doing nothing got you hit after about 5 s, while the first hint was still up | The first bull aims but waits until you have taken a few steps, 11 s at most. First hit when idle: about 20 s |
| Dodging wide survived as long as playing boldly | A close pass baffles the bull, a wide one brings him straight back, and a bored crowd lets more bulls charge at once |
| Late runs were a tangle on small phones | Six bulls at most, and two to four of them may take aim at a time unless the crowd is bored |
| The arena was small on a desktop, the crowd a pattern | The arena takes the shape of the window with the same area. Everybody in the stands has a face, follows you, cheers in a wave or sulks |
| Runs played out alike | Presents: two land, you take one |
| Little reason to come back tomorrow, and nothing for two | Daily run with six day rules; goals for two that unlock these rules for your own games |

| Bots, medians | Second round | Now |
|---|---|---|
| Beginner: survives, points | 56 s, 916 | 56 s, 947 |
| Planner: survives, points | 79 s, 6,133 | 110 s, 10,280 |
| Always dodging wide | 81 s, 1,487 | 88 s, 1,303 |

The bots fare the same in every arena shape from tall phone to wide screen. In the browser they die sooner, because the test rig asks them only every second step; the same handicap halves their time in the simulation too.

Still weak: nobody has tested fun, thumbs or sound. The four presents are balanced only roughly. The duel says little about what a present does beyond its name and picture.

# Second round

How it was played: full runs at normal speed in headless Chrome with real mouse, key and multi-touch input, steered by bots of different skill (solo in German and English, duel over the full 90 seconds, co-op, 360x640, 390x844, 844x390, 1440x900, and once with reduced motion). Part of one run was played move by move on decisions of my own, replaying a fixed seed. No human has played it yet.

## What was wrong

| Found | Changed |
|---|---|
| Nothing good happened for about 15 s, yet tomatoes flew after 8 s | Every run opens with a sleepyhead behind you on the first lane: one close pass and they crash. The crowd is patient for 14 s |
| Always dodging wide lived far longest (155 s against 97 s) | Crowd mood: wide dodges and dawdling drain it. An empty bar brings tomatoes, more gates and faster bulls |
| Lucky crashes cleared the arena for people who planned nothing | Only planned crashes send bulls off. After an accident they shake it off and stay |
| Three kinds of bull, no introductions, nothing new after 40 s | Six kinds, one new every 18 s, each with one readable habit, plus the sleepyhead. Each scene starts calm and ends crowded |
| Crashes gave no sense of build-up | Time slows when a bull you lured is about to hit. Longer freeze, zoom, boom and bigger numbers grow with the payout |
| No reason to come back | 20 commissions, four outfits that change the rules, a best score per outfit, a wall of nine paintings |
| The paintings looked alike | Four palettes, five grounds, and the best crash is signed with a bull in one line |
| The end screen did not say what was close | It names the nearest miss: best score, fiesta, next bull or paint left on the bulls |
| A hit in the duel was worth 50, a crash hundreds | 150 now, about 15 % of all points |

## Found while playing the new version

- A close pass started the fiesta but left you clean, so the best seconds went into walking to the bucket. The fiesta now soaks you in paint and opens a gate.
- "Again" slid below the fold on phones. It now stays in view.
- Introductions got lost behind other hints, or came 5 s late in a full arena. Now they wait their turn, and the newcomer always gets in.
- Good players had a fiesta a third of the time. Each one now makes the crowd harder to please.
- With 22 s scenes hardly anyone would have met the leaky bull. Scenes are 18 s.

## Numbers (bots, medians)

| | Before | After |
|---|---|---|
| Beginner: first crash | 14.6 s | 8.9 s |
| Beginner: survives, points | 58 s, 925 | 56 s, 916 |
| Planner: survives, points | 97 s, 3,413 | 79 s, 6,133 |
| Always dodging wide: survives, points | 155 s, 1,531 | 81 s, 1,487 |
| Longest stretch without a crash, beginner | 16 s | 11.5 s |

Restart takes about 30 ms, the end screen comes after 0.8 s, and runs held 66 to 68 frames per second on the test computer.

## Still weak

- No person has tested whether it is fun, or how it feels under a thumb. Sound has not been heard.
- Dodging wide is no longer comfortable and earns a quarter of the points, but a perfect machine still survives about as long that way as the planner does.
- Late in a run, four or five lanes cross at once. Each is readable, together they are a lot on a small phone.
- Points depend heavily on fiestas, so scores swing between runs. Old best scores still load, but are easier to beat now.
- Commissions and outfits are for playing alone. Two players share only the wall of paintings.
