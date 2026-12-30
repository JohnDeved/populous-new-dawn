# The match server

A Cloudflare Worker at `match.stonehead.app`, with one Durable Object for each match. It is a waiting room first, then the clock of the turns: it gives every order its turn and sends it to all who play or watch. It knows nothing of the engine. Every browser plays the whole game. Which orders it passes on is in [bridge/match-orders.ts](../bridge/match-orders.ts), for the pages and the server alike.

| File | Holds |
| --- | --- |
| `server.ts` | The whole server |
| `cloudflare.d.ts` | The few parts of Cloudflare's runtime that it uses |
| `place.ts` | Stand-ins for the network, the storage and the time, for tests |
| `probe.ts` | Asks the real server, and measures it |

## What a page says

It opens `wss://match.stonehead.app/match/CODE?id=&name=&version=`.

- `CODE` is 10 to 20 of `a-z0-9`. Who knows it can come in, so it has to come from `crypto.getRandomValues`.
- `id` is 16 to 40 letters, random too, and secret. With it a player gets his seat back. The server never tells it to others.
- `new=1` makes the room. `near=` with it says where: `wnam enam sam weur eeur apac apac-ne apac-se oc afr me`. Without it the room is near the player who makes it. A room never moves.
- `version` is a hash of what changes the game: the engine, `bridge/` and the map files. Not of the whole page, or each small change of its looks would part the players.
- `have=` is the last closed turn that the page has. It gets all orders after it.
- `played=1` says that this page had a seat in the room before its line broke, see [Spectators](#spectators).

Then text, as JSON: `{name}`, `{ready}`, `{seat}`, `{chat}`, `{trip}`, `{leave}`, and from the host `{options}`, `{kick: seat}` and `{start}`.

- `{ready: choice}` names the options and seats that the player has seen: the number `choice` of the room, which grows when the options change or somebody takes another seat. Then nobody is ready any more. Any other value takes the word back. A page says it only when the map is loaded, because the clock runs from `{start}` on.
- `{kick: seat}` works only in the waiting room.
- `{chat}` comes to everybody, also from a player who is out. A page should show only the last lines, and let a player mute another.
- `{trip: ms}` is the way to the server and back, as the page has measured it. Everybody sees it at the seat, rounded to 5. A page says it now and then, not with every `pong`: it wakes a room that sleeps. The ways of several players go out together, at most once a second, and are never stored.
- The host is who has made the room. If he is not there before the match, it is the first player who is.

The text `here` says that the page still listens, once a second. The text `ping` comes back as `pong`, so a page can measure its way.

Bytes, all numbers little-endian:

| Size | From a page |
| --- | --- |
| 15 | An order. Its first u32 is the turn it wants, or 0. The rest is the packet of the original |
| 8 | u32 turn, u32 sum of the game after it |

| Size | To a page |
| --- | --- |
| 4 | u32 number of closed turns |
| + 20 for each order | u32 turn, u8 seat, and the 15 bytes as they came |

The JSON to a page is the room (`Told` in `server.ts`), `{chat, from}`, `{differs: turn}` when two games are not equal after that turn, or `{refused}` before the line is closed:

| Refused | Why | What the page does |
| --- | --- | --- |
| `version` | Another version of the game | Stops and says why |
| `over` | The match is over | Stops and says why |
| `full` | The waiting room has four players, or the match eight spectators | Stops and says why. After Start one can watch |
| `again` | The player has come with another line, for example in a second tab. Two that both come back would take turns for ever | Stops and says why |
| `kicked` | The host does not want him | Stops and says why |
| `gone` | There is no such room | Stops and does not try again |
| `limit` | The free day of the server is used up | Stops, and says until when |
| `id`, `flood` | A mistake of the page | |

In place of a line a page can also get 403, 429 or 503: a strange address, too many new lines, or a full room.

**Only a closed turn counts.** An order is sent at once and written at the same time. The end of its turn is only told when it is safe. If the object ends suddenly, an order can be lost, but only one that counted for nobody. So a page that loses its line has to forget the orders of open turns before it comes back.

A turn comes every 83 ms. A page that has heard none for some seconds in a match should open a new line, also when the old one looks open.

The server does not know who has won. When the match is over for a page, it says `{leave}` and closes its line. Otherwise a forgotten tab keeps the clock running for up to 4 hours, and seven of them use up the free day.

`differs` does not say whose game is wrong: that cannot be known. It comes at most once in 10 seconds, then in 20, then in 40, and so on.

## Spectators

Who opens the link of a match that runs and has no seat in it watches. So does a player who is out: his seat stays out, and he never plays again. Only a page that has played and comes back after a hole in its line stays what it was, with `played=1`.

- A spectator gets the same room, orders, turns and chat as the players, with `you: -1` if he has no seat. `watchers` in the room has the names of all who watch now. If a player who is out watches, his seat has `here: false`.
- Of what he says only the sums are read. One that is not that of the players gets him `differs`, him alone, as rarely as the players get theirs. One that comes before the players have said theirs is not looked at.
- He keeps nothing running. Without a line of a player the clock stands. He still hears `pong`, and the match goes on when a player is back. An hour later the room is deleted, and he hears `gone`.
- He costs no write, when he comes, says something or goes.
- When the match ends his line stays open, but nobody can come to watch any more.

## Limits

| What | Limit |
| --- | --- |
| New lines | 60 a minute from one address. Cloudflare [counts roughly, and in each of its places alone](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/#accuracy) |
| Lines of a room | 16. Who has a seat always gets in |
| Spectators | 8 at once |
| Messages of a player or a spectator | 30 a second, and 1000 at once after a hole in the line. A long one counts as one for each 20 bytes. A line that was refused is not counted |
| Size of a message | 2000 |
| Orders | 8 of a player in a turn, 24 turns ahead. What is more than 192 at once is dropped without a word |
| Length of a match | 4 hours |

The free plan has [100,000 requests, 13,000 GB-s and 100,000 written rows a day](https://developers.cloudflare.com/durable-objects/platform/pricing/), for all matches together. Two players with one order a second each need in an hour:

| What | In an hour | Free for |
| --- | --- | --- |
| Rows: one for an order, one for a mark each 10 seconds | 7,600 | 13 hours a day |
| Time of the object, at 128 MB | 460 GB-s | 28 hours a day |
| Requests: 20 messages are one | 800 | 125 hours a day |

- If one of them is used up, matches fail until 00:00 UTC. Nothing is billed. The object [cannot start then](https://developers.cloudflare.com/durable-objects/platform/pricing/), and the Worker catches its error and says `limit`. It knows it by the words `free tier` or `daily`, because the docs name no code for it. If the requests of the Worker itself are used up, a page only sees that there is no line.
- A match that runs can write no more, so its turns stop. Its pages find that out after 4 seconds, come again, and hear `limit`.
- The pricing page says "20 messages are one" for bills, and does not say it for the free limit. If each message counts there, it is 6 hours a day.
- The fastest player writes 43,000 rows an hour. The limits above keep a match working, but somebody who wants to can use up the free day.
- [Pings](https://developers.cloudflare.com/durable-objects/platform/pricing/) are not charged and do not wake the object. For [a place near the players](https://developers.cloudflare.com/durable-objects/reference/data-location/#provide-a-location-hint) and for the count of new lines the docs name no price. A place is a wish, not a promise: `sam`, `afr` and `me` get the nearest place that has objects.
- An empty room is deleted after an hour. For 30 days Cloudflare [can still restore it](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api).

## Test

    node --test server/server.test.ts      the server alone, with stand-ins
    node server/probe.ts                   the real server, for half a minute

## Deploy

A page goes out with each merge, and the server only by hand. So each has to get on with the last one of the other. A page that needs something new of the server comes after it.

    cd server
    npx wrangler@4.177.0 deploy --dry-run  only checks
    npx wrangler@4.177.0 deploy

It needs `wrangler login` once. Matches that run should keep the old code until they end, for a day at most. That is best effort at Cloudflare: an object can start again earlier, with the new code. So the new code has to read what the old one has stored, or a deploy waits until an hour after the last match. After such a start the match jumps 3 to 13 seconds ahead. Wait a minute before you probe the new one. The logs of the Worker stay off in `wrangler.json`: the address of a line holds the secret `id`.
