# Matches

Several players in one game. [server/README.md](../../server/README.md) has the server, [bridge/README.md](../../bridge/README.md) the match itself: turns, guesses and going back. Here is what the page does between the two. `?match=CODE` in the address opens a room, joins it, and comes back to it after a reload. `?match=new` makes one. Nothing else leads there yet, and without it the page loads none of these files.

| File | Its one job |
| --- | --- |
| `app/match/line.ts` | One line to one room: pings, breaks, comes back. It knows nothing of the game |
| `app/match/plan.ts` | What the host has chosen: whether that can be, what is missing, and the plan of the match |
| `app/match/maps.ts` | The maps of the original for several players, with their names, and a small picture of each with the start places |
| `app/match/room.ts` | The room that the player is in, and the match that runs in it. The only file that knows both |

`app/match` and the windows never import each other. They meet in `Room` of `app/parts.ts`, and `main.tsx` puts them together.

## The room

- **The secret id** gives a player his seat back. The browser keeps it for the last four rooms. It is in no report, not in the console, and not in the address of the page.
- **The host's options** come through the server as they are, so every page checks them. One with an option that it does not know leaves the room. The page of the host shows a choice at once, and the next one builds on it.
- **The files of the map** load as soon as it is chosen, and Ready only works once they are there. So nobody waits after Start.
- **The next room** is known to all from the beginning (`next`). "Play again" needs no message: everybody goes there, the first one is the host, and each asks for his old seat.
- **The way** to the server and back is the middle of the last five pings. The page says it when it has changed, at most every 10 seconds.
- Mods are off, and the options have no page for them. They would make the games differ.

## The line

- In a match something comes all the time. After 4 seconds without it the page closes the line itself, because a browser can take a minute. It tries again at once, then less and less often, and at once when the network is back or somebody looks at the page.
- A refusal ends it, only not `flood`. After `again` it must not come back by itself, or two tabs fight for one seat. The page says why, and "Try again" loads it once more. After `gone`, `over`, `playing` and `kicked` that is of no use, so the address forgets the room.
- Nothing hangs on timers or pictures, which a hidden page hardly has. What comes from the server is answered with `here`, and makes the match work if there was no tick for 100 ms.

## In and out

`flow.change` calls `leaves` before anything else takes the place of what is on. That is `room.stop`, so no way out of a match can forget it.

| What | Then |
| --- | --- |
| Quit Game, or the end of the statistics | The page says `{leave}`, and shows the room with its chat. The engine only notes the second: bit 0x20 of `session_flags` |
| Three minutes after nobody is left to fight | The same by itself |
| Ten minutes without anybody looking | The same |
| A reload, a crash, a closed tab | No word to the server. The seat stays for a minute, and the address leads back |
| An error of the engine | "Join again" loads the page once more |

A player who is beaten before the end may watch the others.

`call` in `app/front.ts` calls somebody back who looks at another window: a title, and a sound that is heard for 4 seconds. A browser that does not wake the sound of a hidden page still shows the title.

## Tests

`tests/match-line.test.ts` and `tests/match-room.test.ts` run the real server with `tests/match-net.ts` as the network. The second one has the real game and the flow of the page, too. `node tests/page/match.ts` plays whole matches in real pages, with a long way, a cut line, a reload or a hidden page.
