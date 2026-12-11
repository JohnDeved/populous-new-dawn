import { createNativeTerrain } from '../../app/native-terrain.ts'
import { browserPosition, createWorld, nativePosition } from '../../app/model.ts'
import { createTornado } from '../../app/tornado.ts'
import { stepLiveTornado } from '../../app/tornado-runtime.ts'

// Two loose logs straddle the world seam. The final particle contacts only the western log.
export function seamPickup({ phase = 0, prior = 0, live = false } = {}) {
  const w = createWorld()
  w.land = createNativeTerrain(new Int16Array(16384).fill(100))
  w.land.walkMasks[0].fill(255)
  w.terrainVersion = w.landVersion
  w.units = []
  w.buildings = []
  const tree = {
    id: 639,
    ...browserPosition({ x: 65311, y: 12574 }),
    model: 11,
    logs: 1,
    flags4: 0x20000000,
  }
  const other = {
    id: 638,
    ...browserPosition({ x: 256, y: 12544 }),
    model: 11,
    logs: 1,
    flags4: 0x20000000,
  }
  w.trees = [tree, other]
  if (prior)
    tree.timberMotion = {
      state: 4,
      phase,
      tornadoId: prior,
      h: 100,
      flags2: 0x20000,
      heading: 0,
      life: 0,
      velocity: { x: 0, y: 0, z: 0 },
    }
  const start = { x: 0xff89, y: 0x3100, h: 100 }
  const tornado = createTornado(w.land, start, start, 0, w)
  tornado.heading = 512
  tornado.headingTimer = 10
  const fx = {
    id: 1839,
    kind: 'tornado',
    ...browserPosition(start),
    age: 0,
    duration: Infinity,
    tornado,
  }
  w.effects = live ? [{ ...fx, id: prior, tornado: structuredClone(tornado) }, fx] : [fx]
  w.nextId = 2000
  w.randomState = 0x4a8220
  stepLiveTornado(w, fx)
  return { w, tree, other, fx }
}

export function timberSample(w, tree) {
  const motion = tree.timberMotion,
    point = nativePosition(w, tree)
  return {
    x: point.x & 65535,
    y: point.y & 65535,
    h: motion.h,
    flags2: motion.flags2,
    flags4: tree.flags4,
    heading: motion.heading,
    phase: motion.phase,
    state: motion.state,
    life: motion.life,
    velocity: { ...motion.velocity },
    backlink: motion.tornadoId ?? 0,
    wood: tree.logs * 100,
    rng: w.randomState,
  }
}
