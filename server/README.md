# The match server

A Cloudflare Worker at `match.stonehead.app`, with one Durable Object for each match. It is a waiting room first, then the clock of the turns: it gives every order its turn and sends it to all who play or watch. It knows nothing of the engine. Every browser plays the whole game. Which orders it passes on is in [bridge/match-orders.ts](../bridge/match-orders.ts), for the pages and the server alike.

| File | Holds |
| --- | --- |
| `server.ts` | The whole server |
| `records.ts` | What is written down of each match, for the owner |
| `matches.ts` | Asks these records |
| `cloudflare.d.ts` | The few parts of Cloudflare's runtime that it uses |
| `place.ts` | Stand-ins for the network, the storage and the time, for tests |
| `probe.ts` | Asks the real server, and measures it |

## What a page says

It opens `wss://match.stonehead.app/match/CODE?id=&name=&version=&time=`.

- `CODE` is 10 to 20 of `a-z0-9`. Who knows it can come in, so it has to come from `crypto.getRandomValues`.
- `id` is 16 to 40 letters, random too, and secret. With it a player gets his seat back. The server never tells it to others.
- `name` can be empty. Then he is "Guest" with his number, such as "Guest 5", until he says `{name}`.
- `new=1` makes the room. `near=` with it says where: `wnam enam sam weur eeur apac apac-ne apac-se oc afr me`. Without it the room is near the player who makes it. A room never moves.
- `version` is a hash of what changes the game: the engine, `bridge/` and the map files. Not of the whole page, or each small change of its looks would part the players.
- `time` is when that version was released, in seconds: the time of its commit. It says which of two versions is the newer one. One that lies more than a day ahead counts as none.
- `page=` and `try=` are a name that the page has made up for itself, and the number of its try. A try that it has given up can arrive after the next one. Then it does not take the place of the good line.
- `have=` is the last closed turn that the page has. It gets all orders after it.
- `played=1` says that this page had a seat in the room before its line broke, see [Spectators](#spectators).
- `seat=`, `team=` and `watch=1` say where he would like to be in the waiting room. A page says it when its line comes back, after a reload, and on the way from one match to the next. There `team=` is 0 to 3, the place of the team in the order of the last match.
- `host=1` comes with `new=1` from who makes the room, or was the host of the last match. The first one who says it gets the room.

Then text, as JSON: `{name}`, `{ready}`, `{seat}`, `{team}`, `{watch}`, `{chat}`, `{ally}`, `{beacon}`, `{trip}`, `{updates}`, `{leave}`, and from the host `{options, places}`, `{kick: number}` and `{start}`. What changes nothing gets no answer and costs no write.

- `{ready: choice}` names what the player has seen: the number `choice` of the room, which grows when the options change, or who plays, where or with whom. Then nobody is ready any more. Any other value takes the word back. A page says it only when the map is loaded, because the clock runs from `{start}` on.
- `{options, places}`: the map has so many places. `{start}` works when all who play are ready, there are two teams, and nobody has another version or is updating.
- `{chat}` comes to everybody, also from a player who is out. A page should show only the last lines, and let a player mute another.
- `{ally: text}` comes only to himself and to those who still play in his team, as `{chat, from, team: true}`. Who watches gets none, and who is out neither gets nor gives one: he may see the whole world. It has a word of its own, so that an older server tells nobody instead of everybody.
- `{beacon: [x, y]}` shows a place of the map to the same people, as `{beacon, from}`, while he plays. It is no order and is not kept. Two at once and then one in 1.5 seconds are shown, and more than that are not.
- `{minute}` says what the player saw in the last minute, see [Records](#records). It comes with `{health}`.
- `{track}` is a part of when all came on his screen, as a text of at most 1900 letters, in the form of [bridge/match-track.ts](../bridge/match-track.ts). A few come with `{minute}`.
- `{health}` says once a minute, and at the end, how well the match runs on this computer and how it ended, see [Records](#records) and [app/match/health.ts](../app/match/health.ts). Nobody else hears of it.
- `{trip: ms}` is the way to the server and back, as the page has measured it. Everybody sees it at the seat, rounded to 5. A page says it now and then, not with every `pong`: it wakes a room that sleeps. The ways of several players go out together, at most once a second, and are never stored.
- The host is who has made the room, also while he watches. While he is not there before the match, it is the first player who is. When he comes back he has it again. Somebody who watches never gets it by himself, so a room can be without a host until somebody plays.

The text `here` says that the page still listens, once a second. A player who has said nothing for 5 seconds has `here: false` for the others, and after five minutes he is out. Once only one team is left, who is away has one more minute. The match goes on without waiting for him. A crash looks the same, so somebody who fights alone against him wins only then, or by beating him. The text `ping` comes back as `pong`, so a page can measure its way.

Bytes, all numbers little-endian:

| Size | From a page |
| --- | --- |
| 15 | An order. Its first u32 is the turn it wants, or 0. The rest is the packet of the original |
| 8 | u32 turn, u32 sum of the game after it |
| 76 | Where the player looks, see [Spectators](#spectators). The server does not read what is in it |

| Size | To a page |
| --- | --- |
| 4 | u32 number of closed turns |
| + 20 for each order | u32 turn, u8 seat, and the 15 bytes as they came |

The JSON to a page is the room (`Told` in `server.ts`), `{chat, from}`, `{beacon, from}`, `{camera, from}`, `{differs: turn}` when two games are not equal after that turn, or `{refused}` before the line is closed:

| Refused | Why | What the page does |
| --- | --- | --- |
| `version` | The match runs with another version of the game. Before it: one page here says its `time`, and the other one does not, or neither does and the versions differ | Stops and says why |
| `over` | The match is over, or has reached its four hours. With it comes `next`, the code of the next room, if the options of the host have one | Stops and says why |
| `full` | There are twelve already, those who play and those who watch | Stops and says why |
| `again` | The player has come with another line, for example in a second tab. Two that both come back would take turns for ever | Stops and says why |
| `kicked` | The host has taken him out. The room keeps his `id`, so he does not come in again | Stops and says why |
| `gone` | There is no such room | Stops and does not try again |
| `limit` | The free day of the server is used up | Stops, and says until when |
| `id`, `flood` | A mistake of the page | |

In place of a line a page can also get 403, 429 or 503: a strange address, too many new lines, or a full room.

**Only a closed turn counts.** An order is sent at once and written at the same time. The end of its turn is only told when it is safe. If the object ends suddenly, an order can be lost, but only one that counted for nobody. So a page that loses its line has to forget the orders of open turns before it comes back.

A turn comes every 83 ms. A page that has heard none for two to three seconds in a match should open a new line, also when the old one looks open.

**If the server itself stands still** for up to five seconds, all orders that have waited get the turns that they ask for, and then the turns that are missing come at once. For the pages that is a hole in the line, and they play on meanwhile. After a longer stop the clock goes on from where it was, and the pages go back.

**The clock stands** when no player who is still in has a line, or none has been heard for 15 seconds, for example because the net of one house is gone. It goes on when one of them is back, and until then nobody is out. Once only one team is left the match is decided. Then it runs to its end, as long as a player has a line.

The server does not know who has won. When the match is over for a page, it says `{leave}` and closes its line. Otherwise a forgotten tab keeps the clock running for up to 4 hours, and seven of them use up the free day.

`differs` does not say whose game is wrong: that cannot be known. It comes at most once in 10 seconds, then in 20, then in 40, and so on.

## The waiting room

There are four seats, one for each tribe, and each player has a team. Those with the same number are allies. All others in the room watch. Everybody has a `number` from 4 on that nobody else who is here has, whether he plays or watches. It stays the same when he moves or comes back, as long as the server does not sleep meanwhile. `you`, `host` and `from` are the seat of a player, and the number of a spectator.

- Who comes gets the first free seat and a team of his own. If the map has none, he watches. Only the thirteenth is refused.
- `{team: 5}` leads into this team, `{team: -1}` into a new one, `{watch: true}` to the spectators, and `{seat: 3}` to another start. A spectator who names a seat or a team plays, if a place is free.
- On a seat that is taken the wish stands at the player as `wants`. When the other one names his seat too, the two change. His own seat takes the wish back, and so does every change of the room.
- A new team gets the next number, from 4 on, and none is given twice. So who comes back after a break gets his own team, and not that of a stranger. 0 to 3 are for the teams of the last match.
- A guest moves himself 4 times in a row, and then once in 3 seconds, because each move takes Ready from all. More of them change nothing. To say yes to a change of seats is free, and so is the host.
- With `who` the host moves somebody else: `{who: 6, team: 4}`. His word changes two seats at once. `who` and `kick` are the `number`, because two can change their seats before his word is here. Older pages say the seat.
- If a new map has fewer places, those on the last seats get a free one before it, or watch. Nobody is taken back to a seat by himself, also not after an update.
- **A short break or a reload** changes nothing for the others. Whoever loses his line keeps his place, his number and the host for 10 seconds, but he is not ready any more. The others see him as here and not ready, so the match waits for him. It does not wait for somebody who watches. After 10 seconds he has left, and his page asks for his place again. The same goes for the players after a restart of the server.
- **A line that is silent** for 90 seconds, without a `ping`, is closed. Its player has left at once, and his page comes again when it wakes up. A hidden page can ping only once a minute, so it must not be less. A room that sleeps does not notice: it looks when somebody comes or says something, and once an hour.

**Several versions** can wait in one room. Everybody whose `version` is not that of the page with the latest `time` has `old: true` at his name, whoever came first. Those who watch count too. When a match begins its version is that of the room, and no other one gets in.

- A page says `{updates: true}` before it loads the new version. Then `updates: true` stands at the name, and for a minute the place, the team, the number and the host stay without a line. Who comes back is not ready. `{updates: false}` takes the word back, and after the minute he has left.
- A page from before there was `time` cannot say that it is old. So it only meets others like it with its own version: whoever comes last is refused, as it always was.

## Spectators

Who has watched in the waiting room does so from the first turn on. Who opens the link of a match that runs and has no seat in it watches too. So does a player who is out: his seat stays out, and he never plays again. Only a page that has played and comes back after a hole in its line stays what it was, with `played=1`.

- A spectator gets the same room, orders, turns and chat as the players. `watching` in the room has the number, name and way of all who watch now, and `watchers` only the names, for pages that were loaded before there was more. If a player who is out watches, his seat has `here: false`.
- During a match only the sums are read of what he says, so he cannot help anybody. One that is not that of the players gets him `differs`, him alone, as rarely as the players get theirs. One that comes before the players have said theirs is not looked at.
- **He can see where a player looks.** While somebody watches a match that runs, the room has `cameras: true`. Then the page of a player says where he looks, in 76 bytes that [app/match/cameras.ts](../app/match/cameras.ts) makes and reads. The server gives them only to those who watch, as `{camera, from}` with the bytes in base64, and never to somebody with a seat, or he would see where an enemy looks. A player who is out has no such word any more. Nothing of it is stored, so with each new `Told` a page says it once more: somebody may have come. It is text on the way down, because a page from before this takes all bytes for turns and orders, and passes over text that it does not know.
- He keeps nothing running. Without a line of a player the clock stands. He still hears `pong`, and the match goes on when a player is back. An hour later the room is deleted, and he hears `gone`.
- In a match he costs no write, when he comes, says something or goes.
- When the match ends his line stays open, but nobody can come to watch any more.

## Limits

| What | Limit |
| --- | --- |
| New lines | 60 a minute from one address. Cloudflare [counts roughly, and in each of its places alone](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/#accuracy) |
| Lines of a room | 64, with those that are dead and not closed yet. Who has a seat always gets in |
| People of a room | 12: up to 4 play, the others watch |
| Messages of a player or a spectator | 30 a second, and 1000 at once after a hole in the line. A long one counts as one for each 20 bytes. A line that was refused is not counted |
| Where a player looks | 6 a second, and 300 at once after a hole in the line. They do not count as messages, so they never cost him an order. What is more is dropped, and counts as a message |
| Size of a message | 2000 |
| Orders | 8 of a player in a turn, 24 turns ahead. What is more than 192 at once is dropped without a word |
| Length of a match | 4 hours. Then all hear `over` |

The free plan has [100,000 requests, 13,000 GB-s, 100,000 written rows and 5 million read rows a day](https://developers.cloudflare.com/durable-objects/platform/pricing/), for all matches together. Two players with one order a second each need in an hour:

| What | In an hour | Free for |
| --- | --- | --- |
| Rows: one for an order, one for a mark each 10 seconds | 7,600 | 13 hours a day |
| Time of the object, at 128 MB | 460 GB-s | 28 hours a day |
| Requests: 20 messages are one | 800 | 125 hours a day |

- While somebody watches, a player whose camera moves all the time says 4 messages a second more: 720 requests in an hour. When it rests he says none. They cost no rows.
- If one of them is used up, matches fail until 00:00 UTC. Nothing is billed. The object [cannot start then](https://developers.cloudflare.com/durable-objects/platform/pricing/), and the Worker catches its error and says `limit`. It knows it by the words `free tier` or `daily`, because the docs name no code for it. If the requests of the Worker itself are used up, a page only sees that there is no line.
- A match that runs can write no more, so its turns stop. Its pages find that out after 4 seconds, come again, and hear `limit`.
- The pricing page says "20 messages are one" for bills, and does not say it for the free limit. If each message counts there, it is 6 hours a day.
- Rows are read when an object starts or wakes up: then it reads all orders of its match, 21,600 after three hours of the two players above. A match that runs does not sleep. But after it the pages stay open for the chat, so what they say by themselves must not wake the server. That is why they do not tell their `{trip}` any more then.
- The fastest player writes 43,000 rows an hour. The limits above keep a match working, but somebody who wants to can use up the free day.
- [Pings](https://developers.cloudflare.com/durable-objects/platform/pricing/) are not charged and do not wake the object. For [a place near the players](https://developers.cloudflare.com/durable-objects/reference/data-location/#provide-a-location-hint) and for the count of new lines the docs name no price. A place is a wish, not a promise: `sam`, `afr` and `me` get the nearest place that has objects.
- An empty room is deleted after an hour. For 30 days Cloudflare [can still restore it](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api).

## Records

Who plays, and who has played? `records.ts` writes it into a D1 database, `stonehead-records`. Nobody can read it but who has the login of the Cloudflare account.

    node server/matches.ts              what goes on now, and the last matches
    node server/matches.ts days         how many matches, names and minutes on each day
    node server/matches.ts errors       which errors there were, and on what
    node server/matches.ts minutes ID   how each minute was for each player
    node server/matches.ts replay ID    a match as a file, to play it again. Without ID: the last one
    node server/matches.ts watch ID     the same, and shows it on the live page
    node server/matches.ts "SELECT …"   any other question

| Table | Has |
| --- | --- |
| `rooms` | When it was made, began, ended and was last seen, `state`, the map, closed turns, how often games were not the same, and the version |
| `people` | The name, the country that Cloudflare tells, the team (none for who watches), whether he is here, the usual ping and the one that 95 of 100 are not above, how often his line broke, the turn in which he was out, and `how`: `won` or `lost` as his page says it, `gave up` or `gone`. Then how well the game ran there: browser and system, pictures in a usual and in a slow second, how often it fell behind, and errors with the words of the first one |
| `replays` | All orders of a match, packed, with its map, seed, teams and names, and the sums that the pages have sent. It is written when the match is won or decided, when its clock stops, and when the room goes |
| `minutes` | For each minute and player what his page saw, in the form of [bridge/match-minute.ts](../bridge/match-minute.ts): the ping, the longest gap in the line in each second, how far the page was ahead, how many people had to be elsewhere after a correction and how far, how long the picture was wrong, turns left out, how long the picture stood and how far it jumped, how often the line was gone, orders that came late, what a turn costs, the slowest second, and the graphics card with the settings of the picture |
| `tracks` | When each message has come to a player and each turn on his screen, two to three kilobytes a minute. With the orders it shows what he really saw, mistakes and all: [bridge/match-again.ts](../bridge/match-again.ts) |

- **A link for each match** stands in the list of `matches.ts`: `https://stonehead.app/?replay=` and the name of the match in the records. The name is made by chance and nobody else gets it, but who has the link can watch the match and reads the names of its players. The server answers `GET /replay/NAME` to our pages only. The same orders make another match in another version of the game. So each release also gets the address `m-VERSION-stonehead.webtorrent.workers.dev` ([preview-publish.yml](../.github/workflows/preview-publish.yml)), and the page goes there by itself. A match from before there were such addresses is shown as it is, and the box says that it is another game.
- **A replay** is what the match was: each page plays the same game from the same orders. `node tests/original/replay.ts work/match-….json.gz` plays it and says whether it is the same game at each sum. It needs the version that the players had, and `replay` says when that was released. `watch` opens the live page with the match in the address, after the `#`, so it goes to no server. It shows the match as to a spectator, with a pause, other speeds and a slider for the time ([app/match/replay.ts](../app/match/replay.ts)). The button "Lag of …" shows what one player saw: wherever somebody was elsewhere on his screen, he is drawn there once more, pink and half transparent ([app/picture/ghosts.ts](../app/picture/ghosts.ts)). That needs his track, so it works in matches from the day on which the server began to keep them. The box there says whether it is still the game that the players had. If not, the page of this computer can show it with the version of that day: check that out, `pnpm dev`, and `?watch=/work/match-….json.gz`. Players have no button for it yet. An hour of the two players above has 7,200 orders, 144 KB before they are packed. A match that is more than 1.9 MB when packed is not kept. After a restart of the server in the middle of a match all orders are there, but only the sums from after it, or those from before if they were written by then and are more. A match without any order is not kept. If two pages had different games, the sum is that of the page that spoke first, so the replay can be right and the sum wrong.
- **Somebody says that a match was bad.** First `minutes ID`. The list of matches has the worst of it: `moved`, `stood` and `hole`. What the words mean:
  - Many people moved and a high `ahead`: he was far away, and the others gave many orders. Holes in the line make it worse.
  - `wrong` for longer than half a second at once: his computer does not get done with the better guess. Look at what a turn takes.
  - `ms away`, or `one picture` with many milliseconds: he looked at another window, or his computer stood still. Afterwards the turns run fast for a moment. Once in a match that is nothing, and often it is his computer. Nothing else in that time counts.
  - The picture stood and then went many turns at once: to him everybody was suddenly elsewhere. A hole in the line of more than three seconds does that, or a line that was gone. With holes up to three seconds and a picture that stood all the same, something is wrong with us.
  - Orders sent again: they were lost with a line, and the next one took them.
  - Nothing of all that: it is how things are drawn. Play the match on the page then.

  Then `replay ID` and `node tests/match-seat.ts work/match-ID.json.gz SEAT`. That plays it as this player's page did, over a line like his, and says the same numbers beside those of the records. So one sees whether a change helps. A real line is more uneven than this one, so less happens there than he has seen: compare an old and a new version with it, and not with what he says.
- **States:** `waits`, `plays`, `over` once one team is left or a page says that it has won, and `left` when all have gone before that, or nobody has started. The server does not know who has won, so it takes the word of the pages. A match that plays is seen once in a minute. If that is longer ago, or its clock stands, nobody plays there.
- **`turns`** is the turn of the clock. After a restart that is a little further than what was played.
- **`person`** is made of the number of the room and his `id` (`keyOf`). So he is the same one after a break, and another one in the next room. Nobody can find the `id` from it.
- **What is never in there:** addresses, the chat, the secret `id` of a player, and the code of a room, because who knows it can come in.
- **After 30 days it is deleted,** each night by the cron in `wrangler.json`. D1 itself [can bring back](https://developers.cloudflare.com/d1/reference/time-travel/) what was there in the last 7 days. The page says at the name and in the room what we keep (`KEPT` in `app/windows/match/people.ts`). Who changes one of them has to change the others.
- **A match never waits for it.** If the database does not answer, or its free day is used up, nothing is written and the match goes on.
- **It costs** one write for the room and two for each person, in a minute. The free plan has [100,000 a day](https://developers.cloudflare.com/d1/platform/pricing/), which is 185 hours of matches between four. To delete them after 30 days costs as many again.

## Test

    node --test server/server.test.ts      the server alone, with stand-ins
    node --test server/records.test.ts     what is written down, with an SQLite in place of D1
    node server/probe.ts                   the real server, for half a minute

## Deploy

A page goes out with each merge, and the server only by hand. So each has to get on with the last one of the other. A page that needs something new of the server comes after it. The way back is the other way round: first the page, then the server. An older server does not tell a newer page the teams, so a match in teams falls apart when somebody loads the page again.

    cd server
    npx wrangler@4.177.0 deploy --dry-run  only checks
    npx wrangler@4.177.0 deploy

It needs `wrangler login` once. The first deploy has made the database. Later ones find it by its name. The first room makes the tables. What `probe.ts` and other tests play on the real server is in the records too. Matches that run should keep the old code until they end, for a day at most. That is best effort at Cloudflare: an object can start again earlier, with the new code. So the new code has to read what the old one has stored, or a deploy waits until an hour after the last match. After such a start the match jumps 3 to 13 seconds ahead. Wait a minute before you probe the new one. The logs of the Worker stay off in `wrangler.json`: the address of a line holds the secret `id`.
