/** @param {number} x @param {number} y @param {number} toX @param {number} toY */
const way = (x, y, toX, toY) => Math.hypot(x - toX, y - toY)
/** A place on the ring of the mission, in cells. @param {number} angle */
const onRing = angle => ({ x: 64 + 17 * Math.cos(angle), y: 64 + 17 * Math.sin(angle) })

/**
 * One of each: whatever a mod can do is here once. app/docs/mods.md explains it.
 *
 * @param {import('../types.ts').Api} api
 */
export default async function feast(api) {
  const { game, items } = api
  const [PERSON, BUILDING, SCENERY] = [1, 2, 5]
  const [BRAVE, WARRIOR, SHAMAN] = [2, 3, 7]
  const born = () => api.saved.get('born') ?? 0

  // Settings, on the page Mods
  let mana = 2
  api.settings.add({
    name: 'mana',
    label: 'Mana',
    range: { from: 1, to: 5, step: 1, show: value => `${value} x` },
    standard: 2,
    set: value => (mana = value),
  })

  // A hook on a function of the engine: `before` can change what it gets
  api.hook('add_mana', {
    before(call) {
      if (call.tribe.address === game.player.address) call.args[1] *= mana
    },
  })

  // Another number in a table of the game: huts have room for more people
  const [, , , largeHut] = game.list('building_types', 'building_type')
  if (largeHut) api.change(largeHut, { slots: largeHut.slots + 1 })

  // A sound from numbers. api.read('horn.ogg') would be one from a file
  const RATE = 22050
  const horn = new Float32Array(RATE)
  for (let i = 0; i < RATE; i++) {
    const turn = (i / RATE) * 2 * Math.PI * 220
    const loud = Math.min(i / 2000, 1) * (1 - i / RATE)
    horn[i] = loud * 0.4 * (Math.sin(turn) + Math.sin(2 * turn) / 2 + Math.sin(3 * turn) / 3)
  }
  const sample = await api.sound(horn)
  // Names of cues, elements and actions are the same for all mods, so they begin with the id of this one
  api.cue.add('example horn', () => sample)

  // Every Brave who is born in a hut of the player counts, and the horn sounds. `replace` runs in place of
  // the game's function and gets it, `after` runs behind it
  let isBirth = false
  api.hook('step_hut_birth', {
    replace(original, building) {
      isBirth = true
      original(building)
      isBirth = false
    },
  })
  api.hook('init_person', {
    after({ args: [address] }) {
      const person = game.view('person', address)
      if (!isBirth || person.tribe !== game.globals.player_tribe) return
      api.saved.set('born', born() + 1)
      api.kept.set('most', Math.max(api.kept.get('most') ?? 0, born()))
      api.hear('example horn', person.address)
    },
  })

  // An event: a mission begins, or a saved game goes on
  api.on('mission', () => (shows = true))

  // A key, and something new in the interface. It names no screen, so it asks itself where it is
  let shows = true
  api.action.add('example banner', (_, down) => {
    if (down) shows = !shows
  })
  api.action.key('example banner', { label: 'Feast: banner', key: 'Shift+N' })
  api.layout.add('example banner', (_, { width }) => {
    if (!shows || game.globals.interface_state !== 2) return []
    const words = `Born today: ${born()}`
    // Places are whole units, 480 of them from top to bottom
    const box = { x: Math.floor(width) - 158, y: 8, width: 150, height: 26 }
    return [
      items.area('#401000', box, { opacity: 0.5 }),
      ...items.outline('#f0c040', box),
      items.centredText('f00t3-0', words, box, 13),
    ]
  })

  // Another shape for a model whenever a mission loads the models: trees half as high again
  for (const tree of [13, 14, 15])
    api.model(tree, ({ points }) => {
      for (let i = 1; i < points.length; i += 3) points[i] *= 1.5
    })

  // Things of its own in the world, with Three.js: a flag that goes with the Shaman
  api.picture.layer(({ kit, thing, whereIs }) => {
    const pole = thing(new kit.CylinderGeometry(3, 3, 260, 6).translate(0, 130, 0), 0x604020)
    const cloth = thing(new kit.BoxGeometry(90, 50, 4).translate(48, 230, 0), 0xe0b020)
    let angle = 0
    return {
      draw({ dt, turnPart }) {
        const { shaman } = game.player
        const place = shaman && whereIs(game.view('object', shaman).id, turnPart)
        angle = (angle + dt * 200) % 2048
        for (const one of [pole, cloth]) {
          one.mesh.visible = Boolean(place)
          if (place) one.place(place.x + 60, place.y, place.height, angle)
        }
      },
    }
  })

  // A shader: everything in the light of the evening
  api.picture.shade('world', (colour, { tsl }) => colour.mul(tsl.vec3(1.08, 1, 0.86)))

  // A window, with React and the parts of our own windows
  const { createElement, useGame, parts } = await api.windows.react()
  const { Window, Heading, Text, Button } = parts
  /** @param {{ onClose(): void }} given */
  function Feast({ onClose }) {
    const now = useGame(born)
    return createElement(
      Window,
      { title: 'Feast Day', onClose },
      createElement(Heading, null, 'Born'),
      createElement(Text, null, `Today ${now}, and ${api.kept.get('most') ?? 0} on the best day.`),
      createElement(Button, { onClick: onClose }, 'Back')
    )
  }
  /** @type {(() => void) | undefined} */
  let close
  api.action.add('example window', (_, down) => {
    if (!down || close) return
    const remove = api.windows.add('feast', () =>
      createElement(Feast, { onClose: () => close?.() })
    )
    close = () => {
      remove()
      close = undefined
    }
  })
  api.action.key('example window', { label: 'Feast: window', key: 'Shift+H' })

  // A mission: a ring of land around a lake, with a hill in the north
  api.level({
    number: 200,
    name: 'The Ring',
    spells: [2, 3, 5, 12, 17],
    buildings: [1, 2, 3, 4, 7],
    height(x, y) {
      const ring = 420 - 9 * (way(x, y, 64, 64) - 17) ** 2
      const hill = 700 - 60 * way(x, y, 64, 44)
      return Math.max(ring, hill) + 20 * Math.sin(x) * Math.cos(y)
    },
    objects: [
      { class: PERSON, model: SHAMAN, tribe: 0, ...onRing(1.6) },
      ...[1.4, 1.5, 1.7, 1.8, 1.9, 2].map(angle => ({
        class: PERSON,
        model: BRAVE,
        tribe: 0,
        ...onRing(angle),
      })),
      { class: BUILDING, model: 1, tribe: 0, ...onRing(1.15) },
      { class: PERSON, model: SHAMAN, tribe: 1, ...onRing(4.7) },
      ...[4.5, 4.6, 4.8, 4.9].map(angle => ({
        class: PERSON,
        model: WARRIOR,
        tribe: 1,
        ...onRing(angle),
      })),
      ...Array.from({ length: 24 }, (_, i) => ({
        class: SCENERY,
        model: 1 + (i % 3),
        ...onRing(2.3 + i / 11),
      })),
    ],
  })
}
