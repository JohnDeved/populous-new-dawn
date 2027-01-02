# Players for whole matches

A bot plays complete matches with the eyes, the camera and the hands of a person. It gets better by playing against its older versions, and it finds faults of the multiplayer over bad lines.

    node tests/war/war.ts match A B     who is better: pairs of matches until it is clear, or --pairs 10
    node tests/war/war.ts why A B       one page about the last matches of the two
    node tests/war/war.ts line          a list of matches over bad lines, --only NAME for one of them
    node tests/war/war.ts again FILE    plays a match again from its file

A and B are a file of a mind, `champion`, `defender`, `old` (the bot of the other tests), `idle`, or a computer tribe: `weak`, `village`, `strong`. All of them take `--seed`, `--cores` and `--body top` or `middling`.

## One brain, two grounds

| File | Has |
| --- | --- |
| `champions/` | the minds: what to do. The champion has a number for a name. `defender.ts` is as strong, and has Firewarriors and Towers: the champion has none. A mind imports `mind.ts` and nothing else, and `wall.ts` looks |
| `mind.ts` | what a mind sees and can ask for |
| `eyes.ts`, `way.ts` | what a player knows: what was in the picture, the small map and the panel, and from where one finds the way home |
| `hand.ts` | how he does it: one pointer, the keys and the camera of the page, at human speed and with misses |
| `table.ts` | **the table:** one engine for all players. Fast, for training |
| `line.ts` and `../match-play.ts` | **the line:** a page and an engine for each, the real server, delays and troubles |
| `judge.ts`, `why.ts`, `tally.ts`, `file.ts` | who is better, why, how he holds his home, and the file of a match |
| `village.ts` | the computer player of the original in a seat |

A mind gets its pictures late, by the time in which the body reacts, and nothing but what `Me` in `mind.ts` has. It does one deed after the other, and each takes the time that the hand needs. Nothing in a mind or a hand knows on which ground it plays. Nobody makes the hand better to win.

Results, match files, faults and the champions before the last one go to `work/multiplayer/fullmatch/`, which Git does not see. To play such an old one, copy it into `tests/war/challengers/`: a mind finds `mind.ts` only from there. The same is so for the raiders `raid-early`, `siege` and `flank`, who punish a weak home. Two results count as comparable only with the same `rules` in `ledger.jsonl`: that is a hash of the hand, the eyes, the table, the judge and the committed engine.

## The table of `line`

Champion and defender play each other there, so that Towers and the shots of Firewarriors are tried over bad lines too. Two defenders mostly find no winner in 25 minutes, so a race has two champions.

The first part must be 0 everywhere:

| Column | What it counts |
| --- | --- |
| `state` | turns after which a page had another state than a plain game that never goes back |
| `told`, `unhealed` | the server says that games differ, and those that did not get the same again |
| `vanished` | orders that a player gave on a calm line and that never counted, or that counted twice |
| `undead` | dead Shamans who live again on a screen, and nobody brought them back |
| `stuck` | a key, a button, a spell or a building that is down or in the hand for 5 s, and the player does not hold it |
| `end` | pages that were told another winner, or that somebody else is out |
| `again` | the orders give another match in an engine of their own |
| `broken` | an error, or objects in a cell that hang together wrongly |

The second part says how a line feels, for each player: better guesses that moved somebody (`corrected`), people who had to jump there, dead people who live again (`revived`), own orders that counted `later`, were `lost`, or `refused` by the match. `surprise` is how many of 1,000 deeds the player did not see work, and `on table` the same without a line. `stood` are ticks without the turn that was due, `skipped` are holes in the turns. Then the sounds of people and things, against those that he hears if nothing is guessed: `missing`, `twice`, for something that `never` happened, and `late` by more than half a second. `voices` are those for attack groups that he never heard, of all.

Nobody can say that these must be 0, but some have a limit in `line.ts`, well above what we have seen on good lines: `corrected`, `missing`, `twice`, `never`, and `surprise` on the line and on the table. Above it the match has a fault too.

The third part names the surprises of all players, on the line and on the table. One that is much more frequent on the line is perhaps a lost click. The game also refuses some deeds: who has won cannot build any more.

A match with a fault leaves its file in `faults/`. The same plan gives the same match, so `again FILE` shows the fault again. Look first whether it is the game, the test or the player. The number of an old fault may only go down.

`--only race` plays a slow line against a fast one, with changed seats, until somebody has won.

`war.test.ts` belongs to `pnpm run check`: a short match on the table, the same three times, and a short one over a bad line with a spectator.
