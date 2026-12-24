# Defeated Ghost Army followers

## Retirement on the defeat turn

[The tribe rebuild](../generated/004ecac0.c) keeps registered ghosts in the
person list but excludes them from population. [The outcome processor](../generated/00418e30.c)
uses that count. On the first defeat, [0041b8b0](../generated/0041b8b0.c)
walks the allocated list, saving the next pointer before removal. For this
tribe's class-1 people it calls [004ef180](../generated/004ef180.c) when
`flags4 & 0x800` is set. The earlier [building damage probe](../../scripts/check-native-building-damage.py)
intercepts that request.

Run the [retirement probe](../../scripts/check-native-defeated-ghosts.py) with
the verified D3D executable, SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.

```sh
.tools/decomp/oracle/bin/python scripts/check-native-defeated-ghosts.py "$POPULOUS_EXE"
```

Ten controlled campaign and multiplayer cases supply linked class-1 records
in one map cell. Blue and Green have a living Brave, Blue also has a ghost,
and Red has already lost. We run a count-only rebuild, then the outcome
processor at turns 31, 32 and 48. We omit defeat presentation with tribe
flag `0x10000`, return no puff allocation and intercept sound and network
delivery. The probe observes and executes `004ef180 → 004d4b50 → 004edcf0`.

* With only a flagged Brave or six flagged people of models 2–7, Yellow
  loses on turn 32 like the empty control. By the time the outcome call
  returns, each ghost has class zero, deletion bit set, cell membership
  cleared and class counter 3. Neither the active list nor the cell chain
  contains it. The delayed recycling of storage does not keep a live actor.
* An unflagged Shaman alone or alongside a ghost prevents defeat. In every
  case the Blue ghost stays linked. By turn 48 there are no repeat removals
  or additional credits. Only campaign awards a credit for Yellow.
* These supplied records isolate the flag and list behavior. They do not
  imply that every model occurs in an ordinary cast. For the controlled
  cast and Mission 13 objective, see [the count evidence](https://github.com/JohnDeved/populous-new-dawn/pull/1649#issuecomment-8022730198).

In the port, keep the full participant list for the outcome decision.
Retire ghosts during the defeated tribe's cleanup before later object work
can visit them. The existing immediate person removal path releases physical
ownership without processing a combat death. This does not establish native
puff, audio, object-pool reuse or general end-of-game parity.
