import { rebindRuntimeTerrainPicking } from './runtime-terrain-picking.ts'
import {
  recordWaterUpdateKey,
  WATER_UPDATE_REASON,
  type WaterUpdateMetrics,
} from './water-update-reasons.ts'
import { tribeForTeam } from './world-types.ts'
import type { GameScene } from './scene.ts'
import * as THREE from 'three'
import { effectFrame, nativeModel, texture } from './scene-assets.ts'
import originalEffects from './original-effects.json'
import rollingTimber from './original-loose-timber.json'
import {
  readTerrainTextures,
  terrainAtlas,
  updateFootprintTiles,
  terrainTextureBounds,
} from './terrain-texture.ts'
import { terrainTiles } from './terrain-visibility.ts'
import {
  registerTerrainSubmissionOwner,
  replaceTerrainSubmissionGeometry,
} from './terrain-submission-owner.ts'
import { waterCell, waterPoint, waterTexture } from './water.ts'
import { terrainPointHeight } from './native-terrain.ts'
import {
  nativePosition,
  browserPosition,
  walkable,
  campaignPosition,
  type Point,
  type Tree,
  type Effect,
} from './model'
import { campaignShamanTeams } from './campaign-runtime.ts'
import { vertexLighting } from './projection.ts'
import { reincarnationStoneRise, reincarnationStones, sinkingStoneHeight } from './reincarnation.ts'
import { timberScale } from './timber.ts'
import { updateWaveShake } from './scene-entities.ts'
import rules from './original-rules.json'

export function initializeTerrain(scene: GameScene) {
  scene.terrainMap.colorSpace = THREE.NoColorSpace
  scene.terrainMap.minFilter = THREE.LinearFilter
  scene.terrainMap.magFilter = THREE.LinearFilter
  scene.waterMap.colorSpace = THREE.NoColorSpace
  scene.waterMap.wrapT = THREE.RepeatWrapping
  scene.waterMap.wrapS = THREE.RepeatWrapping
  scene.waterMap.minFilter = THREE.LinearFilter
  scene.waterMap.magFilter = THREE.LinearFilter
  const ready = Promise.all(
    [scene.environment.landscape.terrain, 'waves.bin'].map(name =>
      fetch(`/original/${name}`, { signal: scene.terrainLoad.signal }).then(response => {
        if (!response.ok) throw new Error(`Terrain texture load failed: ${response.status}`)
        return response.arrayBuffer()
      })
    )
  ).then(([buffer, waves]) => {
    if (scene.terrainLoad.signal.aborted) return
    if (waves.byteLength !== 65536) throw new Error('Invalid original wave table')
    scene.terrainTextures = readTerrainTextures(buffer)
    scene.waves = new Uint8Array(waves)
    const indexed = waterTexture(scene.terrainTextures, 0),
      pixels = scene.waterMap.image.data as Uint8Array,
      palette = scene.terrainTextures.palette
    indexed.forEach((c, i) =>
      pixels.set([palette[c * 4], palette[c * 4 + 1], palette[c * 4 + 2], 255], i * 4)
    )
    scene.waterMap.needsUpdate = true
    scene.updateTerrainTexture()
    scene.waterState = ''
  })
  const terrain = new THREE.InstancedMesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: {
        map: { value: scene.terrainMap },
        waterMap: { value: scene.waterMap },
      },
      vertexShader: `
          attribute vec2 landUv;
          attribute float surface;
          attribute vec3 light;
          attribute vec3 highlight;
          varying vec2 land, waterUV;
          varying float sea;
          varying vec3 diffuse, specular;
          void main() {
            land = landUv;
            waterUV = vec2(uv.x + 8., -uv.y - 8.) / 16.;
            sea = surface;
            diffuse = light;
            specular = highlight;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
      fragmentShader: `
          uniform sampler2D map, waterMap;
          varying vec2 land, waterUV;
          varying float sea;
          varying vec3 diffuse, specular;
          void main() {
            gl_FragColor = sea > .5 ? texture2D(waterMap, waterUV) : texture2D(map, land);
            gl_FragColor.rgb = clamp(gl_FragColor.rgb * diffuse + specular, 0., 1.);
          }`,
    }),
    9
  )
  terrainTiles.forEach(([x, z], i) =>
    terrain.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x * 256, 0, z * 256))
  )
  terrain.userData.nativeRelative = true
  terrain.userData.painterGround = true
  terrain.userData.terrainGrid = true
  registerTerrainSubmissionOwner(terrain)
  return { terrain, ready }
}

function placeReincarnationStone(scene: GameScene, group: THREE.Object3D) {
  const point = group.userData.groundPoint as Point,
    site = scene.world.levelStart?.find(site => site.tribe === group.userData.startTribe),
    born = site?.stoneTurns[group.userData.startStone as number]
  const sinking = sinkingStoneHeight(
    scene.world,
    group.userData.startTribe,
    group.userData.startStone
  )
  group.visible = sinking !== null && (!site || born != null)
  if (typeof sinking === 'number') {
    group.position.y = sinking / 128
    return
  }
  if (!group.visible) return
  group.position.y =
    (terrainPointHeight(scene.world.land, nativePosition(scene.world, point)) +
      reincarnationStoneRise(site && born != null ? scene.world.turn - born : scene.world.turn)) /
    128
}

export function rebuildTerrain(scene: GameScene) {
  const w = scene.world
  let geo = scene.terrain.geometry
  if (geo.getAttribute('position')?.count !== 128 * 128 * 6) {
    geo.dispose()
    geo = new THREE.BufferGeometry()
    for (const [name, size] of [
      ['position', 3],
      ['uv', 2],
      ['landUv', 2],
      ['surface', 1],
      ['light', 3],
      ['highlight', 3],
    ] as const)
      geo.setAttribute(
        name,
        new THREE.Float32BufferAttribute(new Float32Array(128 * 128 * 6 * size), size)
      )
    replaceTerrainSubmissionGeometry(scene.terrain, geo)
    rebindRuntimeTerrainPicking(scene)
  }
  const positions = geo.getAttribute('position'),
    uv = geo.getAttribute('uv'),
    landUV = geo.getAttribute('landUv'),
    surfaces = geo.getAttribute('surface')
  let vertex = 0
  const [low, high] = terrainTextureBounds(32)
  for (let z = -128; z < 128; z += 2)
    for (let x = -128; x < 128; x += 2) {
      const i = scene.landIndex(x, z + 2),
        sea = Number(waterCell(w.land, i))
      const corners =
        w.land.flags[i] & 1
          ? [
              [0, 0],
              [1, 1],
              [1, 0],
              [0, 0],
              [0, 1],
              [1, 1],
            ]
          : [
              [0, 0],
              [0, 1],
              [1, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ]
      for (const [dx, dz] of corners) {
        const px = x + dx * 2,
          pz = z + dz * 2
        positions.setXYZ(vertex, px, w.land.heights[scene.landIndex(px, pz)] / 128, pz)
        uv.setXY(vertex, px, pz)
        // Each original terrain texture has its own inset endpoints. Keep
        // these separate from the spatial coordinates used by open water.
        landUV.setXY(
          vertex,
          ((x + 128) / 2 + low + dx * (high - low)) / 128,
          ((z + 128) / 2 + low + dz * (high - low)) / 128
        )
        surfaces.setX(vertex, sea)
        vertex++
      }
    }
  for (const attribute of [positions, uv, landUV, surfaces]) attribute.needsUpdate = true
  geo.boundingBox = null
  geo.boundingSphere = null
  // Two unsigned wave samples divided by eight produce heights from 0 to 63.
  scene.view.terrainHeights = [Math.min(0, ...w.land.heights), Math.max(63, ...w.land.heights)]
  scene.updateView()
  scene.terrainVersion = w.landVersion
  scene.waterState = ''
  for (const d of scene.decorations.children) {
    const p = d.userData.point as Point | undefined
    if (p) {
      scene.locate(d, p)
      d.visible = walkable(w.terrain, p)
    }
    if (d.userData.groundPoint) placeReincarnationStone(scene, d)
  }
}

export function updateTerrainTexture(scene: GameScene) {
  if (scene.disposed || !scene.terrainTextures) return
  const w = scene.world,
    marks = w.footprints
  const terrainChanged =
    scene.terrainMapVersion !== w.landVersion ||
    !w.land.shadows.every((v, i) => v === scene.terrainShadows[i])
  let fullUpload = false,
    bounds: NonNullable<GameScene['terrainAtlasState']>['updatedBounds'] = null
  if (terrainChanged) {
    const previous = scene.terrainAtlasState
    scene.terrainAtlasState = terrainAtlas(
      w.land,
      scene.terrainTextures,
      scene.terrainAtlasState,
      32,
      marks.pixels,
      previous ? undefined : (scene.terrainMap.image.data as Uint8Array)
    )
    bounds = scene.terrainAtlasState.updatedBounds
    fullUpload = !!bounds && !previous
    scene.terrainMapVersion = w.landVersion
    scene.terrainShadows.set(w.land.shadows)
  }
  if (!scene.terrainAtlasState || (!bounds && !marks.dirty.size)) return
  // Preserve all CPU edits while no GPU destination can accept the subimage.
  fullUpload ||= scene.renderer.getContext().isContextLost()
  scene.terrainMap.image = { data: scene.terrainAtlasState.pixels, width: 4096, height: 4096 }
  // An unbound DataTexture supplies the full CPU image plus source stride/offset.
  // Footprint tiles and changed terrain rectangles need no packed staging copy.
  scene.terrainUpload.image = scene.terrainMap.image
  const region = new THREE.Box2()
  updateFootprintTiles(scene.terrainAtlasState, w.land, scene.terrainTextures, marks, (x, y) => {
    if (
      fullUpload ||
      (bounds && x >= bounds[0] && y >= bounds[1] && x + 32 <= bounds[2] && y + 32 <= bounds[3])
    )
      return
    region.min.set(x, y)
    region.max.set(x + 32, y + 32)
    scene.renderer.copyTextureToTexture(scene.terrainUpload, scene.terrainMap, region, region.min)
  })
  marks.dirty.clear()
  if (fullUpload) scene.terrainMap.needsUpdate = true
  else if (bounds) {
    // One bounding rectangle avoids a full 64 MiB upload for local land/shadow
    // edits, without turning dense changes into thousands of GPU calls. The
    // renderer initializes pending/restored/disposed destinations from the full
    // CPU image before copying; the source remains unbound, as for footprints.
    region.min.set(bounds[0], bounds[1])
    region.max.set(bounds[2], bounds[3])
    scene.renderer.copyTextureToTexture(scene.terrainUpload, scene.terrainMap, region, region.min)
  }
}

export function landIndex(scene: GameScene, x: number, z: number) {
  return ((Math.round((-z - 8) / 2) & 127) << 7) | (Math.round((x + 8) / 2) & 127)
}

export function updateWater(scene: GameScene, metrics?: WaterUpdateMetrics) {
  if (scene.disposed) return
  if (!scene.waves) {
    if (metrics) metrics.reasons |= WATER_UPDATE_REASON.missingWaves
    return
  }
  const w = scene.world,
    key = `${w.turn}:${w.landVersion}:${w.lightRevision}:${scene.terrain.geometry.id}`
  const previous = scene.waterState
  if (metrics) recordWaterUpdateKey(metrics, previous, key)
  if (key === previous) return
  scene.waterState = key
  // Shared wet points animate height/light; the acquired texture stays spatial.
  const pos = scene.terrain.geometry.getAttribute('position'),
    surface = scene.terrain.geometry.getAttribute('surface'),
    light = scene.terrain.geometry.getAttribute('light'),
    highlight = scene.terrain.geometry.getAttribute('highlight')
  for (let j = 0; j < pos.count; j++) {
    const i = scene.landIndex(pos.getX(j), pos.getZ(j)),
      p = waterPoint(w.land, i, w.turn, scene.waves)
    // 0x4673b0 uses the same diffuse conversion on coast and land; only
    // open-water triangles suppress the additive warm light channel.
    const colors = vertexLighting(p.color, surface.getX(j) ? 0 : 0xfdb935)
    pos.setY(j, p.height / 128)
    light.setXYZ(
      j,
      ((colors.diffuse >>> 16) & 255) / 255,
      ((colors.diffuse >>> 8) & 255) / 255,
      (colors.diffuse & 255) / 255
    )
    highlight.setXYZ(
      j,
      ((colors.specular >>> 16) & 255) / 255,
      ((colors.specular >>> 8) & 255) / 255,
      (colors.specular & 255) / 255
    )
  }
  highlight.needsUpdate = true
  light.needsUpdate = true
  pos.needsUpdate = true
}

function setTimberFrame(sprite: THREE.Sprite, object: number) {
  if (object === 23) {
    sprite.material.map = texture('effects')
    effectFrame(sprite, originalEffects.animations.log[0])
    return
  }
  const frame = rollingTimber.frames[object - 24]
  sprite.material.map = texture('loose-timber')
  sprite.userData.atlasTransform.set(
    frame.w / rollingTimber.width,
    frame.h / rollingTimber.height,
    frame.x / rollingTimber.width,
    1 - frame.h / rollingTimber.height
  )
  sprite.scale.set(frame.w, frame.h, 1)
}

export function makeDecorations(scene: GameScene) {
  for (const tree of scene.world.trees) {
    if (tree.logs < 1) continue
    if (tree.model === 11) {
      const f: Effect = {
        ...tree,
        kind: 'trail',
        sprite: { sequence: 'log', frame: 0 },
        age: 0,
        duration: 1,
      }
      const g = scene.makeFx(f)
      scene.animateFx(g, f)
      g.userData.timberObject = tree.timberMotion?.object ?? 23
      if (g.userData.timberObject !== 23) setTimberFrame(g.userData.sprite, g.userData.timberObject)
      scene.locate(g, tree, tree.timberMotion && tree.timberMotion.h / 45)
      g.userData.point = tree
      scene.decorations.add(g)
      continue
    }
    const g = new THREE.Group()
    g.add(nativeModel(rules.sceneryObjects[tree.model], 2, 4, false, scene.environment))
    scene.locate(g, tree, tree.submergence && tree.submergence.h / 45)
    g.userData.point = tree
    scene.decorations.add(g)
  }
  for (const team of campaignShamanTeams(scene.world)) {
    const center = campaignPosition(scene.world, team)
    const stones = reincarnationStones(scene.world.land, nativePosition(scene.world, center))
    for (const [index, stone] of stones.entries()) {
      const group = new THREE.Group()
      group.name = 'reincarnation-stone'
      group.userData.startTribe = tribeForTeam(team)
      group.userData.startStone = index
      group.userData.groundPoint = browserPosition(stone)
      group.add(nativeModel(30, 2, 4, false, scene.environment))
      scene.locate(group, group.userData.groundPoint)
      scene.orientModel(group, (stone.heading * Math.PI) / 1024)
      placeReincarnationStone(scene, group)
      scene.decorations.add(group)
    }
  }
  scene.decorationTrees = scene.world.trees
}

export function updateTerrainFrame(scene: GameScene) {
  if (scene.terrainVersion !== scene.world.landVersion) {
    scene.rebuildTerrain()
  }
  scene.updateTerrainTexture()
}

export function updateDecorationsFrame(scene: GameScene) {
  const trees = scene.world.trees.map(t => (t.logs >= 1 ? '1' : '0')).join('')
  if (trees !== scene.treeSignature || scene.decorationTrees !== scene.world.trees) {
    scene.treeSignature = trees
    scene.releaseGroup(scene.decorations)
    scene.decorations.clear()
    scene.makeDecorations()
  }
  for (const group of scene.decorations.children) {
    if (group.userData.groundPoint) placeReincarnationStone(scene, group)
    const tree = group.userData.point as Tree | undefined
    if (tree?.model === 11 && tree.timberMotion) {
      scene.locate(group, tree, tree.timberMotion.h / 45)
      const object = tree.timberMotion.object ?? 23
      if (group.userData.timberObject !== object) {
        setTimberFrame(group.userData.sprite, object)
        group.userData.timberObject = object
      }
    }
    if (tree && tree.model !== 11) {
      if (tree.submergence) {
        group.position.y = tree.submergence.h / 128
        group.userData.nativeTilt = tree.submergence.tilt
        group.userData.nativeRoll = tree.submergence.roll
      } else if (group.userData.nativeTilt !== undefined) {
        scene.locate(group, tree)
        delete group.userData.nativeTilt
        delete group.userData.nativeRoll
      }
      updateWaveShake(
        group as THREE.Group,
        tree,
        nativePosition(scene.world, tree),
        scene.gameClock.animationFrame,
        scene.waveFrames
      )
      const mesh = group.children[0] as THREE.Mesh
      mesh.userData.nativeSize =
        tree.burn?.scale ??
        timberScale(
          Math.round(tree.logs * 100),
          rules.sceneryWood[tree.model],
          mesh.userData.nativeScale
        )
      group.visible = tree.logs > 0
    }
  }
}
