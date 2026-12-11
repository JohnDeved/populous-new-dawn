// Evaluated in the game page. Use the same authored route for presentation and checkpoint comparisons.
export async function earnTornadoNotice() {
  const world = window.testStore.getWorld(),
    { command, placeBuilding, select, setSelection, tick } = await import('/app/model.ts'),
    bridge = world.shrines.find(shrine => shrine.kind === 'bridgeEffect'),
    tornado = world.shrines.find(shrine => shrine.kind === 'tornado')
  let earnedPoll
  const until = (ready, limit, label) => {
    for (let i = 0; i < limit && !ready(); i++) {
      if ((world.turn & 63) === 49 && !world.ai.variables[11]) {
        earnedPoll = {
          turn: world.turn,
          remaining: tornado.remaining,
          randomState: world.randomState,
          variables: Array.from(world.ai.variables),
          nextSerial: world.messages.nextSerial,
        }
      }
      tick(world, 1 / 12)
    }
    if (!ready()) throw new Error(`${label} timed out at turn ${world.turn}`)
  }
  until(() => world.turn >= 122, 200, 'Mission 2 opening state')
  select(world, 'brave')
  if (!placeBuilding(world, 'camp', { x: -99, z: -105 }))
    throw new Error('Mission 2 warrior camp placement failed')
  const camp = world.buildings.find(
    building => building.team === 'blue' && building.kind === 'camp'
  )
  until(() => camp.progress === 1, 3000, 'Mission 2 warrior camp construction')
  until(() => !world.units.some(unit => unit.builder), 1000, 'Mission 2 builders')
  setSelection(
    world,
    world.units
      .filter(unit => unit.team === 'blue' && unit.kind === 'brave' && unit.hp > 0)
      .slice(0, 8)
      .map(unit => unit.id)
  )
  if (!command(world, camp)) throw new Error('Mission 2 warrior training command failed')
  until(
    () =>
      world.units.filter(unit => unit.team === 'blue' && unit.kind === 'warrior' && unit.hp > 0)
        .length >= 8,
    10000,
    'Mission 2 warrior training'
  )
  select(world, 'shaman')
  if (!command(world, bridge)) throw new Error('Mission 2 Land Bridge worship command failed')
  until(() => bridge.uses === 1, 10000, 'Mission 2 Land Bridge worship')
  until(
    () => !world.effects.some(effect => effect.kind === 'bridge'),
    5000,
    'Mission 2 Land Bridge effect'
  )
  select(world, 'shaman')
  if (!command(world, tornado)) throw new Error('Mission 2 Tornado worship command failed')
  until(
    () => world.messages.slots.some(message => message?.stringId === 644),
    10000,
    'Mission 2 positioned message'
  )
  select(world, 'brave')
  if (!command(world, tornado)) throw new Error('Mission 2 follower Tornado worship command failed')
  until(
    () => world.messages.slots.some(message => message?.stringId === 642),
    10000,
    'Mission 2 Tornado instruction'
  )
  world.speed = 0
  window.testStore.update()
  const guidance = world.messages.slots.find(message => message?.stringId === 644),
    instruction = world.messages.slots.find(message => message?.stringId === 642)
  return {
    guidance: structuredClone(guidance),
    instruction: structuredClone(instruction),
    rng: world.randomState,
    earnedPoll,
  }
}
