# Matches

Several players in one game. [server/README.md](../../server/README.md) has the server, [bridge/README.md](../../bridge/README.md) the match itself: turns, guesses and going back. Here is what the page does between the two.

**The way in** is Multiplayer in the main menu, or the link of a friend: `?match=CODE`. Who creates or joins a room has it in his address from then on, so a reload leads back into the room and its match. If the match runs already, the link leads to [watching](#watching). Until the server has made a new room the address is `?match=new`, so a reload tries it once more. Leaving clears it. The history of the browser gets no new entry. The link or code may have signs around it, such as a dot of the sentence that it came in. If there is no code in the address, the page says so.

**All of it is in the main program,** with its windows, their style and React. After a release a file that loads later can be gone, or not there yet for a minute, and the link to a match must always open. The first line to the server is made when somebody creates or joins.

| File | Its one job |
| --- | --- |
| `app/match/address.ts` | The room in the address of the page |
| `app/match/line.ts` | One line to one room: pings, breaks, comes back. It knows nothing of the game |
| `app/match/cameras.ts` | Where the players look: what the page of a player says of it, and what the page of somebody who watches makes of that |
| `app/match/plan.ts` | What the host has chosen: whether that can be, what is missing, and the plan of the match |
| `app/match/maps.ts` | The maps of the original and of its expansion for several players, with their names, and a small picture of each with the start places |
| `app/match/presses.ts` | What the player presses, for the log of the match, see [the reports](platform.md#reports-of-players). Nothing that he types |
| `app/match/room.ts` | The room that the player is in, and the match that runs in it. The only file that knows both |

`app/match` and the windows never import each other. They meet in `Room` of `app/parts.ts`, and `main.tsx` puts them together.

## The room

- **The secret id** gives a player his seat back. The browser keeps it for the last four rooms. It is in no report, not in the console, and not in the address of the page.
- **Everybody has a place:** in a team, or among those who watch. `move` leads to another one, and what comes of it is told by the server alone, see [server/README.md](../../server/README.md#the-waiting-room). Tribe and start are the seat. A match can be of any teams, also on a map with more places: the tribes without a player are gone from the start.
- **The host's options** come through the server as they are, so every page checks them. With an option that it does not know it has no map, and leaves when the match begins. The page of the host shows a choice at once, and the next one builds on it. Once the match has begun only what the server says counts: it drops a choice that comes after Start. A match with less than two teams, or with a player without a place on the map, begins on no page.
- **On the page** a headline says what is played. On the left is a box for each team with a row for each player, and right below them small tags for those who watch. Two boxes have "vs" between them, three or four stand two by two. When all are alone they need no heading. On the right is the map, and below it the chat. At the bottom stands what the match waits for, beside one main button. On an upright phone the map, the boxes and the chat are below each other, and the boxes scroll if they have to. Numbers in the large letters are words, because the 1 of the original looks like an I.
  - **The main button** is Start for the host, and Ready for every other player. The page of the host says that he is ready in the same message as Start, and not before. If somebody else becomes the host, nobody is ready who has not said so himself. The new host reads "You are the host now", and Start waits 2.5 seconds: it has come to the place of the button that he may be about to press. For somebody who is ready the button is "Cancel".
  - **Nobody chooses a kind of game.** It follows from where people are. While the map has room for another player, each box ends with one dashed row "+ Play here". It leads there, also somebody who watches. Where a player cannot go himself, such as in his own box, it only says "Free". "Watch" stands behind those who watch.
  - "+ New team" is a dashed row below two boxes, or the next box after three. It is there if somebody whom the player can move can have one, and as "Free" for the next one who comes. There are always two boxes, so with one team the empty one is the new team. On an upright phone the row is only there for who can press it.
  - A mouse can drag a row or a tag into a box, onto "New team" and to those who watch: the player his own, the host all. It waits a second for the server and then is where the server has put it. Only his own move takes it out of the hand, and not that of another one. Fingers scroll, so they only press.
  - **When somebody else moves, the boxes grow or shrink.** A button that has just come to another place takes no click for 350 ms, or a hand that is on its way would press what it has not seen. `calm.tsx` looks where all buttons are before and after each news.
  - A press on somebody else opens what can be done with him. For the host: move, mute, kick. For a player: join him, mute. **A mute is for the person,** by his number at the server, wherever he sits and whatever he calls himself. If he comes anew it finds him by his name, but only if nobody else here has that name or had it before, and never by "Guest". When all are alone the menu names the others, because their boxes have no number. On a full map no box has a free place, so this is the way into another team. A small arrow at the names says so then, if more than two play.
  - The pen at his own name says that a click changes it, also for who watches. What he types stays when somebody moves him or the teams.
  - The colour of a player opens the four colours. So do the starts on the map, which show who begins where. For a taken one the page asks its owner: he reads "Swap colours?" at the name of the other. The host needs no answer.
  - "Change" opens a page with all maps, only for the host. A click takes one and leads back, Esc and "Back" only lead back. Those too small for the players are dim, but he can take them. Then the last ones watch.
  - The address of the room does not show. "Copy invite link" copies it, and on a phone "Invite" opens the list of its apps. If the browser refuses, the address stands there, to copy by hand.
- **"Leave" and "Kick" ask "Sure?"** at the same place, once. The second click of a double click is no answer.
- **The chat** keeps the last 50 lines. If there are more, the oldest line goes of whoever has the most, so nobody can push out what the others have said. A line that has not come back when the connection breaks is said again once it stands again. If the server had it and only the way back broke, the others read it twice. The Enter that ends a word of a Japanese or Chinese keyboard sends nothing, in no field.
- **The files of the map** load as soon as it is chosen, and Ready and the Start of a host who plays only work once they are there and the picture stands. So nobody waits after Start, also not for the file of 2D-HD in the minute after a release. Who chooses the old look again waits no more. If one does not come the page says so.
- **The next room** is known to all from the beginning (`next`). "Play again" needs no message: everybody goes there and asks for his old place, seat and team, or among those who watch. The host is the host again, also if he watches or comes later. Until he or a player is there, nobody has a map. Who opens the link of a match that is over reads that, and "Go to the next one" leads to this room, if the server says which one it is. If a line breaks after the match, the server may say the same to somebody who has watched it. He reads his result, so "Play again" leads to his old place as ever.
- **The pictures of the maps** come with the first call of `picture`, all from the small pack `maps`, and are drawn once.
- **A reload** in the room leads back to the same place, which the tab keeps in `sessionStorage`. Who leaves comes anew.
- **Pages and servers of before:** their teams are for the seats, in the options of the room. A new page reads them there, so it comes back into a match of old pages, and into a room that an old page has made. A page from before there were several versions in a room does not come into one of a new page, and says that the versions differ. On the new server old pages play a match to its end. After it each of them gets the first free seat or watches: somebody who has watched can come before a player, and can be the host. On an old server everybody is alone, only free seats can be taken, nobody can watch before the match, and after it each gets the first free seat.
- **A new version while people wait.** Players need the same game, `VITE_MATCH`: the hash of the engine, the bridge and the map files. A page whose game is old says "New version" at the bottom, and its main button is "Update". It knows it from the [new release](platform.md#delivery) on the site, or from the server when somebody with a newer one is in the room. The time of the release decides which one is newer.
  - The click asks the site for the page, as [the card](platform.md#delivery) does, and loads it. The player is back in the same place, and still the host. Meanwhile the others read "Updating..." at his name. The chat is in no other place, so the tab keeps it, also what he was typing. A line of somebody who has left has his name in it from then on.
  - If the site still has the old page, there is no line, or the page does not come in 15 seconds, the room says so, and the button is "Try again". Nothing loads without a click.
  - Whoever has the newest one reads for whom the room waits. "Old version" stands at their names, and Start waits for them, also for those who watch. The host can take somebody out.
  - If only the looks of the page are new, the room says nothing.
  - The options of the host can have a map that an old page does not know. Then it has no map, until its player has updated.
- **The way** to the server and back is the middle of the last five pings. The page says it when it has changed, at most every 10 seconds.
- **Mods rest,** because they would make the games differ: from Create or Join until the player goes back to the main menu. The options have no page for them, and one that is dropped on the page is refused. A mod can leave something behind in the game, so where one has run, or is just starting, the page is loaded again without it. First the page looks whether it can be loaded. If not, it stays and says so. The mods start again without another load.
- Saves, cheats, speed, the recorder and the own gameplay rest while the match runs, and come back after it. A match begins the same after a mission, a demo or the star map, and what is played after it has nothing of it: `tests/match-start.test.ts`.

## The line

- In a match something comes all the time. A `pong` does not count, because the platform also answers for a match that stands still. After 4 seconds without anything the page closes the line itself, because a browser can take a minute. It tries again at once, then less and less often, and at once when the network is back or somebody looks at the page.
- A refusal ends it, only not `flood`. After `again` it must not come back by itself, or two tabs fight for one seat. The page says why, and "Try again" loads it once more. After `gone`, `over`, `kicked` and `limit` that is of no use, so the address forgets the room. `version` comes from a match that runs, and from a room with a page that is too old to say that it is. Then all have to load it again. Whoever loads a page with a new engine during a match does not come back into it. He reads that there is a new version since, and has no "Try again".
- **The free day of the server can be used up.** Then the server says `limit`, and the page says until when, in the player's own time. If it cannot even say that, the browser only knows that there is no line. So who waits for a room reads that the server does not answer and may be at its limit: after 1.5 seconds if the line is refused, and after about 10 if nothing answers. The page goes on trying, and Back works.
- Nothing hangs on timers or pictures, which a hidden page hardly has. What comes from the server is answered with `here`, and makes the match work if there was no tick for 100 ms.

## In and out

`flow.change` calls `leaves` before anything else takes the place of what is on. That is `room.stop`, so no way out of a match can forget it.

| What | Then |
| --- | --- |
| Quit Game, or the end of the statistics | The page says `{leave}`, and shows the room with its chat. The engine only notes the second: bit 0x20 of `session_flags` |
| Three minutes after nobody is left to fight, 15 seconds for somebody who watches | The same by itself |
| Ten minutes without anybody looking | The same |
| A reload, a crash, a closed tab | No word to the server. The seat stays for five minutes, or for one more once only one team is left, and the address leads back |
| An error of the engine | "Join again" loads the page once more, "Menu" leads to the room |

A player who is beaten before the end may watch the others.

The key M opens the chat also while the game is paused. The original opens none then, but there is most to say. With fingers a [button at the top](controls.md#8-touch) does it, and shuts it again, as a tap beside the chat does. Who watches has none. If the lines are too long for the window only they give way, and scroll. The names with "Mute" and the field always stay.

**For the own team only:**

- **K opens the chat for the team,** and the button before the field, or Tab, changes between "All" and "Team". It opens when the key goes down and not with the next tick, or fast letters would be keys of the game. Who has no ally gets the chat for all. The line says "to the team".
- **A place for the team** (I, or O beside W, A, S and D), for 10 seconds, with what players know from version 1.5: smoke in the colour of who shows it, with his name, and a yellow exclamation mark that blinks on the round map. If the place is not near what an ally sees, he gets a message tab with the same mark, and a click leads there. Else he hears the sound of a new message. All of it is the original's: the smoke of a full hut, its picture 550 and its message for information. `bridge/beacon.ts` puts them only into the world of these players, as the light of a click, so nothing of it is in the turns or in their sums.
- Only those who still play in the team get either from the server. Who watches or is out does not: he may see the whole world, or be a friend of the others. A mute is for both.
- A line that was begun for the team never goes to all by itself, also if the last ally leaves meanwhile. Only the button and Tab change it.
- On a server of before they come to nobody.

`call` in `app/front.ts` calls somebody back who looks at another window: a title, and a sound that is heard for 4 seconds. A browser that does not wake the sound of a hidden page still shows the title.

## Watching

Who opens the link of a match that runs, and has no seat in it or has lost his, watches. He is not asked, and neither is the host. So does everybody who was among those who watch in the room, from the first turn on. For the windows `room.watches` is set, and `room.you` is no seat, also if the server still knows his old one. What the server does with him is in [server/README.md](../../server/README.md#spectators), and what the match does in [bridge/README.md](../../bridge/README.md#who-only-watches).

- **First all turns until now** are played, with "Catching up... 43%". Each picture gives 40 ms to that, because there is nothing else to see. From the link into a match of half an hour with 180 people it took 2.3 seconds on an M5, and 10 seconds when the browser made that six times as slow.
- **At the top, in the sky,** stands "Free" and the name of each player who is not out, with the number of his followers, as on his panel. A click takes his eyes. Tab goes to the next one, Shift+Tab back. At first he has the eyes of a player. The panel, messages, chat, "Paused" and the time that is left are at the edges, so nothing is hidden. On a phone it is below the buttons.
- **With the eyes of a player he sees what that player sees,** live: the place, the direction, the zoom, the tilt and the world view. A click on a name goes there at once. His own hands do not move that camera, or the edge of the window would tear it away under the names. All other keys work.
  - **Together with the match:** the page of the player notes where the camera is, twice in a turn, with the time of the match. Who watches is 6 turns behind the server, so he has the next places before he needs them. A smooth curve goes through them, and each comes at the same time of the match as with the player. So a click is where he looks.
  - **Messages** have 6 of these each, 4 in a second, and only if the camera has moved. The page says them only while the server says that somebody watches. An older server never does.
  - **Another window or look** has the same middle, the same direction and about the same distance. The whole world fills each window. With the three views of the original the picture takes the nearest one, on the way that the original has.
  - **Without news** the camera stays where it was last. If a message is late the picture stands, and then goes on up to 3 times as fast. A far jump is a cut. While nothing at all is known of a player the camera is that of who watches, as with "Free".
  - **At the beginning** each page has its own flight to the land, at its own time: with 2D-HD the first picture can come seconds later. So the page of a player says nothing before he has landed, and who watches from the first turn on sees his own flight to the end. Both end at the same place. Who comes later is with the player at once.
- **Free** is with nobody's eyes: without a panel and without messages. The camera is his own again, and begins where it is.
- He reads the chat and the news. M opens no field for him.
- **The players** read "Anna is watching", and "Anna has stopped watching" 15 seconds after her line is gone. A reload or a short break is no news. The chat with M has the names of all who watch.
- **The end:** he reads who has won, and 15 seconds later comes the room with "Play again". In the next room he watches again, until he takes a place himself. When all players have left before anybody has won, no turn comes any more, and he reads that.
- If he leaves before the end, his line closes, and the button is "Watch again".

## Tests

`tests/match-line.test.ts` and `tests/match-room.test.ts` run the real server with `tests/match-net.ts` as the network. The second one has the real game and the flow of the page, too. `tests/match-camera.test.ts` has two real pages that play and two that watch them, with 2D-HD and with the views of the original, and compares where they look at the same time of the match. `node tests/page/match.ts` plays whole matches in real pages, from the main menu and back to it, with a long way, a cut line, a reload or a hidden page. `tests/match-teams.test.ts` plays teams of one to three to the end, as each of them and as somebody who watches.

In `tests/page/match.ts` somebody watches from the room on. The match ends when the first team gives up, and all go to the next one in the same teams. `--teams 1,3` is for other teams. With `--watch 1` somebody without a seat comes in the middle and clicks and presses everything. Then he follows the camera of a player, with three pairs of looks. Of each there are two pictures of the same turn in `work/match/`, `eyes-` and so on. `?scene=m1&parts` has a page "Match" with every state of the room, without a server.

`node tests/page/room.ts` is for the room and the chat with a mouse and on phones: wrong and old links, double clicks, keyboards that put letters together, a look whose file is late, and the button of the chat.

`node tests/page/update.ts lobby` has four people in a room and two builds whose games differ. They update one after the other, one of them from a site that lags behind.
