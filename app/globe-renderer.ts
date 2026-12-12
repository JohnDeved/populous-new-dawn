import * as THREE from 'three'
import {
  globePalette,
  globeCircle,
  globeTowerFill,
  globeTowerRadius,
  globeEffectFrame,
  globeFootprint,
  globeBuildingIcon,
  globeIconRect,
  globeMesh,
  globePoint,
  globeShade,
  globeStars,
  globeVisible,
  moveGlobeStars,
  type GlobeView,
} from './globe.ts'
import { terrainAtlas, type TerrainTextures } from './terrain-texture.ts'
import { buildingModel, nativePosition, unitInvisibleToPlayer, type World } from './model.ts'
import { tribeForTeam } from './world-types.ts'
import { nativeUnitModel } from './unit-kinds.ts'
import { hasSwarmRuntime } from './swarm.ts'
import hud from './original-hud.json'
import effects from './original-effects.json'
import { firewarriorCircleLength } from './melee-engagement.ts'
import { lineQuad } from './lightning.ts'

// 0x5168e0: draw the four one-pixel strips inside the rectangle.
function outlineMarkerRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.fillRect(x, y, w, 1)
  ctx.fillRect(x + w - 1, y, 1, h)
  ctx.fillRect(x, y + h - 1, w, 1)
  ctx.fillRect(x, y, 1, h)
}

// The world view has its own flat terrain and markers; ordinary models, waves
// and people sprites belong to the ground renderer.
export class GlobeRenderer extends THREE.Group {
  map = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  land = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: this.map } },
      vertexShader: `attribute float shade, shine; varying vec2 tex; varying float light, spec;
      void main(){tex=uv;light=shade;spec=shine;gl_Position=vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D map;varying vec2 tex;varying float light,spec;
      void main(){gl_FragColor=vec4(clamp(texture2D(map,tex).rgb*light+spec,0.,1.),1.);}`,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    })
  )
  stars = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { pixelRatio: { value: 1 } },
      vertexShader:
        'uniform float pixelRatio;attribute vec3 color;varying vec3 rgb;void main(){rgb=color;gl_PointSize=pixelRatio;gl_Position=vec4(position,1.);}',
      fragmentShader: 'varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}',
      depthTest: false,
      depthWrite: false,
    })
  )
  canvas = document.createElement('canvas')
  markers = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(this.canvas),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
    })
  )
  icons = new Image()
  effects = new Image()
  tintedEffects = new Map<string, HTMLCanvasElement>()
  phase = 0
  spellRange: { x: number; y: number; radius: number; tribe: number } | null = null
  offsets = new Int32Array(32)
  buildingIcons = new Set<number>()
  starPosition: { x: number; y: number } | null = null
  starsDirty = false
  view: GlobeView | null = null
  atlas: ReturnType<typeof terrainAtlas> | undefined
  version = -1
  shadows = new Uint8Array(16384)
  constructor() {
    super()
    this.map.colorSpace = THREE.NoColorSpace
    this.map.minFilter = THREE.LinearFilter
    this.map.magFilter = THREE.LinearFilter
    this.map.generateMipmaps = false
    this.map.wrapS = THREE.RepeatWrapping
    this.map.wrapT = THREE.RepeatWrapping
    this.markers.material.map!.colorSpace = THREE.SRGBColorSpace
    this.markers.material.map!.minFilter = THREE.NearestFilter
    this.markers.material.map!.magFilter = THREE.NearestFilter
    this.markers.material.map!.generateMipmaps = false
    this.markers.material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        'gl_Position=vec4(position.xy,0.,1.);'
      )
    }
    this.icons.src = '/original/hud.png'
    this.effects.src = '/original/effects.png'
    this.add(this.stars, this.land, this.markers)
    this.children.forEach((object, i) => {
      object.userData.nativeIgnore = true
      object.frustumCulled = false
      object.renderOrder = 10000 + i
    })
    this.visible = false
    // Until the real atlas is ready, never submit (and upload) the placeholder.
    this.land.visible = false
  }
  // Drag parallax uses clamped velocity, even when the map moves farther.
  moveStars(position: { x: number; y: number }, delta?: { x: number; y: number }) {
    const previous = this.starPosition ?? position,
      dx = delta?.x ?? ((position.x - previous.x) << 16) >> 16,
      dy = delta?.y ?? ((position.y - previous.y) << 16) >> 16
    if (dx || dy) {
      moveGlobeStars(this.offsets, dx, dy)
      this.starsDirty = true
    }
    this.starPosition = { x: position.x, y: position.y }
  }
  update(view: GlobeView, world: World, textures: TerrainTextures) {
    this.moveStars(view)
    if (
      !this.atlas ||
      this.version !== world.landVersion ||
      !world.land.shadows.every((v, i) => v === this.shadows[i])
    ) {
      const previous = this.atlas
      this.atlas = terrainAtlas(world.land, textures, previous, 8)
      if (this.atlas.updated) {
        if (!previous) {
          this.map.image = { data: this.atlas.pixels, width: 1024, height: 1024 }
          this.land.visible = true
        }
        this.map.needsUpdate = true
      }
      this.version = world.landVersion
      this.shadows.set(world.land.shadows)
    }
    const previous = this.view
    if (
      !previous ||
      this.starsDirty ||
      Object.keys(view).some(k => view[k as keyof GlobeView] !== previous[k as keyof GlobeView])
    ) {
      this.starsDirty = false
      this.view = { ...view }
      const positions: number[] = [],
        uv: number[] = [],
        shade: number[] = [],
        shine: number[] = []
      for (const triangle of globeMesh(view)) {
        const maxX = Math.max(...triangle.points.map(p => p.x)),
          maxY = Math.max(...triangle.points.map(p => p.y))
        for (const p of triangle.points) {
          const q = globePoint(view, p.x << 9, p.y << 9),
            light = globeShade(view, q)
          positions.push((q.x * 2) / view.width - 1, 1 - (q.y * 2) / view.height, 0)
          // Original per-triangle maximum-edge inset, repacked into the shared
          // atlas. Native texture-cache rectangles/filter seams remain open.
          const u = (((p.x << 19) - (p.x === maxX ? 1 : 0)) >> 16) & 31,
            v = (((p.y << 19) - (p.y === maxY ? 1 : 0)) >> 16) & 31
          uv.push(
            (((triangle.tile.x - 68) & 127) * 8 + u + 0.5) / 1024,
            (((59 - triangle.tile.y) & 127) * 8 + 7 - v + 0.5) / 1024
          )
          shade.push(light.diffuse / 255)
          shine.push(light.specular / 255)
        }
      }
      this.land.geometry.dispose()
      this.land.geometry = new THREE.BufferGeometry()
      for (const [name, data, size] of [
        ['position', positions, 3],
        ['uv', uv, 2],
        ['shade', shade, 1],
        ['shine', shine, 1],
      ] as const)
        this.land.geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
      const stars = globeStars(view, this.offsets)
      this.stars.geometry.dispose()
      this.stars.geometry = new THREE.BufferGeometry()
      this.stars.geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          stars.flatMap(p => [
            ((p.x + 0.5) * 2) / view.width - 1,
            1 - ((p.y + 0.5) * 2) / view.height,
            0,
          ]),
          3
        )
      )
      this.stars.geometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(
          stars.flatMap(p => [
            ((p.color >>> 16) & 255) / 255,
            ((p.color >>> 8) & 255) / 255,
            (p.color & 255) / 255,
          ]),
          3
        )
      )
    }
    this.drawMarkers(view, world, textures)
  }
  drawMarkers(view: GlobeView, world: World, textures: TerrainTextures) {
    if (this.canvas.width !== view.width || this.canvas.height !== view.height) {
      this.canvas.width = view.width
      this.canvas.height = view.height
    }
    const ctx = this.canvas.getContext('2d')!
    ctx.clearRect(0, 0, view.width, view.height)
    ctx.imageSmoothingEnabled = false
    const color = (index: number) =>
      `rgb(${textures.palette.slice(index * 4, index * 4 + 3).join(',')})`
    const locate = (p: { x: number; z: number }) => {
      const n = nativePosition(world, p)
      return globeVisible(view, n.x, n.y) ? globePoint(view, n.x, n.y) : null
    }
    const polygon = (points: number[], fill: string, outline = true) => {
      ctx.beginPath()
      ctx.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      if (outline) {
        ctx.strokeStyle = color(globePalette.outline)
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    const range = (
      origin: { x: number; y: number },
      radius: number,
      tribe: number,
      phase: number | null
    ) => {
      const fill = color(globePalette.tribes[tribe])
      for (const line of globeCircle(view, origin, radius, phase)) {
        ctx.globalAlpha = line.alpha / 255
        polygon(lineQuad(line), fill, false)
      }
      ctx.globalAlpha = 1
    }
    const buildings = new Map(
      world.buildings.map(b => [b.id, { id: b.id, kind: b.kind, tribe: tribeForTeam(b.team) }])
    )
    // 0041d730 walks active Towers before spell range and cells.
    for (const b of world.buildings) {
      if (b.kind !== 'tower' || b.hp <= 0 || b.progress < 1) continue
      const tribe = tribeForTeam(b.team)
      if (!world.manaTribes[tribe]?.active) continue
      const position = nativePosition(world, b)
      let resident = 0,
        outline = 0
      if (tribe === world.manaWorld.playerTribe) {
        // 0041f160 uses the first resident for both specialist outlines.
        const first = b.admission?.occupants[0]
        const occupant = first && world.objectCells.objects.get(first)
        if (
          occupant &&
          !(occupant.flags2 & 1) &&
          'class' in occupant &&
          occupant.class === 1 &&
          'model' in occupant &&
          typeof occupant.model === 'number'
        ) {
          resident = occupant.model
          if (resident === 4) outline = 0x500
          if (resident === 6) {
            // 0040a3f0 checks the person’s current cell, independently of admission.
            const cell = ((occupant.y & 65535) >> 9) * 128 + ((occupant.x & 65535) >> 9)
            const inTower =
              !!(world.land.flags[cell] & 0x200) &&
              buildings.get(world.land.buildingIds[cell] & 1023)?.kind === 'tower'
            outline = firewarriorCircleLength(occupant.h, inTower, world.manaWorld.gameFlags) << 8
          }
        }
      } else {
        const cell = ((position.y & 65535) >> 9) * 128 + ((position.x & 65535) >> 9)
        if (world.manaWorld.levelFlags & 4 && !(world.land.flags[cell] & 8)) continue
      }
      // 0040b450 also requires a nonzero occupancy count for the fill.
      const radius =
        resident && b.admission?.inside
          ? globeTowerRadius(resident, Math.round(b.foundation * 45))
          : 0x400
      const fan = globeTowerFill(view, position, tribe, radius)
      // One fill avoids seams along shared radii. Range visibility is independent.
      if (fan.wedges.length) {
        ctx.beginPath()
        for (const [start, end] of fan.wedges) {
          ctx.moveTo(fan.center.x, fan.center.y)
          ctx.lineTo(start.x, start.y)
          ctx.lineTo(end.x, end.y)
          ctx.closePath()
        }
        ctx.globalAlpha = ((fan.color & 15) * 16) / 255
        ctx.fillStyle = color(hud.alphaColors[fan.color >> 4])
        ctx.fill()
        ctx.globalAlpha = 1
      }
      if (outline) range(position, outline, tribe, null)
    }
    if (this.spellRange)
      range(this.spellRange, this.spellRange.radius, this.spellRange.tribe, this.phase)
    this.buildingIcons.clear()
    for (let cell = 0; cell < world.land.flags.length; cell++) {
      const flags = world.land.flags[cell]
      if (!(flags & 0x680)) continue
      const footprint = globeFootprint(
        view,
        cell,
        flags,
        buildings.get(world.land.buildingIds[cell] & 1023),
        {
          player: world.manaWorld.playerTribe,
          turn: world.turn,
          fog: !!(world.manaWorld.levelFlags & 4),
          // ponytail: native cell concealment byte has no live owner yet.
          concealed: 0,
        }
      )
      if (!footprint) continue
      if (footprint.buildingId !== null) this.buildingIcons.add(footprint.buildingId)
      if (!footprint.quad) continue
      ctx.globalAlpha = footprint.translucent ? ((footprint.color & 15) * 16) / 255 : 1
      polygon(
        footprint.quad.flatMap(p => [p.x, p.y]),
        color(footprint.translucent ? hud.alphaColors[footprint.color >> 4] : footprint.color),
        false
      )
    }
    ctx.globalAlpha = 1
    // 0x41e5b0/0x41f680 shapes, with browser canvas rasterization. Complete
    // native queue order, selection flags and palette scheduling remain open.
    for (const tree of world.trees) {
      const p = tree.logs > 0 && locate(tree)
      if (p) {
        polygon(
          [p.x - 4, p.y + 3, p.x - 1, p.y - 4, p.x + 3, p.y + 3],
          color(globePalette.outline),
          false
        )
        polygon([p.x - 3, p.y + 2, p.x, p.y - 3, p.x + 2, p.y + 2], color(globePalette.tree), false)
      }
    }
    for (const u of world.units) {
      if (u.inside !== null || u.hp <= 0 || unitInvisibleToPlayer(world, u)) continue
      const p = locate(u)
      if (!p) continue
      const tribe = tribeForTeam(u.team),
        { x, y } = p
      let apparent = tribe
      // 0041e733 uses the wide marker path only. Other players see a
      // Brave in the real color until the disguise countdown finishes.
      if (u.kind === 'spy' && view.width > 320 && tribe >= 0) {
        // Match the active countdown in world-turn, including Tower entry.
        const person =
            u.flight ?? u.fight?.motion ?? u.native ?? u.entry?.person ?? u.builder?.person,
          disguise = person?.disguise ?? tribe << 6,
          owned = tribe === world.manaWorld.playerTribe
        if (!(disguise & 63) || (owned && !(world.turn & 2))) apparent = disguise >>> 6
        if (owned) {
          polygon([x - 4, y + 4, x, y - 4, x + 4, y + 4], color(globePalette.tribes[apparent]))
          continue
        }
      }
      const fill = color(tribe < 0 ? globePalette.wild : globePalette.tribes[apparent])
      if (u.kind === 'shaman' && u.team === 'blue')
        polygon([x - 4, y + 4, x, y - 4, x + 4, y + 4], fill)
      else if (u.kind === 'warrior') polygon([x - 3, y, x, y - 3, x + 3, y, x, y + 3], fill)
      else if (u.kind === 'preacher' || u.kind === 'firewarrior') {
        // 0x41f680, models 4 and 6. Paint both cross arms before either outline.
        const cross = u.kind === 'preacher'
        ctx.fillStyle = fill
        if (cross) {
          ctx.fillRect(x - 4, y - 2, 8, 4)
          ctx.fillRect(x - 2, y - 4, 4, 8)
        } else ctx.fillRect(x - 4, y - 4, 8, 8)
        ctx.fillStyle = color(globePalette.outline)
        if (cross) {
          outlineMarkerRect(ctx, x - 4, y - 2, 8, 4)
          outlineMarkerRect(ctx, x - 2, y - 4, 4, 8)
        } else outlineMarkerRect(ctx, x - 4, y - 4, 8, 8)
      } else {
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        ctx.fillStyle = fill
        ctx.fill()
        ctx.strokeStyle = color(globePalette.outline)
        ctx.stroke()
      }
    }
    // 0041e172 queues the child center, then five signed offsets. Bucket 7
    // paints in reverse order, even when several points coincide.
    for (const { swarm } of world.effects) {
      if (!swarm || !hasSwarmRuntime(swarm)) continue
      const size = view.width > 320 ? 2 : 1
      ctx.fillStyle = color(globePalette.outline)
      for (const { x, y, jitter, hidden } of swarm.insects) {
        if (hidden || !globeVisible(view, x & 0xfe00, y & 0xfe00)) continue
        const cell = ((y & 65535) >> 9) * 128 + ((x & 65535) >> 9)
        // 004f1280 exempts owned children from both cell checks.
        if (
          swarm.tribe !== world.manaWorld.playerTribe &&
          ((world.manaWorld.levelFlags & 4 && !(world.land.flags[cell] & 8)) ||
            world.land.regions[cell] & (1 << swarm.tribe))
        )
          continue
        for (let i = 8; i >= 0; i -= 2) {
          const point = globePoint(view, x + jitter[i], y + jitter[i + 1])
          ctx.fillRect(point.x, point.y, size, size)
        }
        const center = globePoint(view, x, y)
        ctx.fillRect(center.x, center.y, size, size)
      }
    }
    if (this.icons.complete && this.icons.naturalWidth) {
      const icon = (q: { x: number; y: number } | null, id: number) => {
        const r = (hud.rects as Record<string, { x: number; y: number; w: number; h: number }>)[id]
        if (!q || !r) return
        const rect = globeIconRect(view, q, r.w, r.h)
        ctx.drawImage(this.icons, r.x, r.y, r.w, r.h, rect.x, rect.y, rect.width, rect.height)
      }
      for (const b of world.buildings) {
        if (b.progress < 1 || b.hp <= 0 || !this.buildingIcons.has(b.id)) continue
        const position = nativePosition(world, b),
          cell = ((position.y & 65535) >> 9) * 128 + ((position.x & 65535) >> 9)
        if (world.manaWorld.levelFlags & 4 && !(world.land.flags[cell] & 8)) continue
        const occupants = world.units.filter(u => u.inside === b.id && u.hp > 0),
          id = globeBuildingIcon(
            buildingModel(b),
            occupants.length,
            b.team === 'blue',
            occupants.map(u => nativeUnitModel(u.kind))
          )
        icon(globePoint(view, position.x, position.y), id)
      }
      for (const shrine of world.shrines)
        icon(locate(shrine), shrine.kind === 'vault' ? 0x7a : 0x7b)
    }
    this.drawEffects(ctx, view, world, textures)
    // 0041e460 / 0041eb6e: bucket 9 draws last. Ordinary fights bypass fog,
    // but their map cell still has to be on the visible side of the globe.
    if (this.icons.complete && this.icons.naturalWidth) {
      const { 59: r } = hud.rects
      for (const fight of world.fights) {
        if (fight.encounter || !((fight.markerCounter ?? 0) & 4)) continue
        const { x, y } = nativePosition(world, fight)
        if (!globeVisible(view, x & 0xfe00, y & 0xfe00)) continue
        const p = globePoint(view, x, y)
        ctx.drawImage(this.icons, r.x, r.y, r.w, r.h, p.x - (r.w >> 1), p.y - r.h, r.w, r.h)
      }
    }
    this.markers.material.map!.needsUpdate = true
  }
  drawEffects(
    ctx: CanvasRenderingContext2D,
    view: GlobeView,
    world: World,
    textures: TerrainTextures
  ) {
    if (!this.effects.complete || !this.effects.naturalWidth) return
    for (const f of world.effects) {
      const sequence = f.sprite?.sequence
      if (
        sequence !== 'blastTrail' &&
        sequence !== 'spellTrail' &&
        !(sequence === 'blastShot' && f.sprite!.frame >= 4)
      )
        continue
      const animation = f.animation ?? {
          object: 1120 + f.sprite!.frame,
          draw: 29,
          f1: 0,
          palette: 15,
          renderFlags: 2,
        },
        position = nativePosition(world, f),
        cellX = position.x & 0xfe00,
        cellY = position.y & 0xfe00,
        cell = (cellY >> 9) * 128 + (cellX >> 9),
        tribe = tribeForTeam(f.team ?? 'wild')
      if (
        animation.renderFlags & 16 ||
        ('flags4' in animation && Number(animation.flags4) & 0x20000) ||
        !globeVisible(view, cellX, cellY)
      )
        continue
      // Native unseen-cell gating exempts owned effects. The live concealment
      // byte and complete mixed-class allocation/queue order remain open.
      if (
        world.manaWorld.levelFlags & 4 &&
        !(world.land.flags[cell] & 8) &&
        tribe !== world.manaWorld.playerTribe
      )
        continue
      const frame = globeEffectFrame(animation)
      if (!frame) continue
      // Original descriptors use only 240 (untinted), 0, 7 and 15. Other
      // out-of-file AL pointers need native runtime palette ownership first.
      if (frame.palette !== null && (frame.palette < 0 || frame.palette >= hud.spriteColors.length))
        continue
      const frames = (
          effects.animations as Record<
            string,
            { index: number; w: number; h: number; source: number }[]
          >
        )[sequence],
        art = frames.find(r => r.source === frame.id)
      if (!art) continue
      const q = globePoint(view, position.x, position.y),
        x = q.x - (art.w >> 1),
        y = q.y - art.h,
        sx = (art.index % 8) * 256,
        sy = Math.floor(art.index / 8) * 256
      if (frame.palette === null)
        ctx.drawImage(this.effects, sx, sy, art.w, art.h, x, y, art.w, art.h)
      else {
        const key = `${art.index}-${frame.palette}`
        let tinted = this.tintedEffects.get(key)
        if (!tinted) {
          tinted = document.createElement('canvas')
          tinted.width = art.w
          tinted.height = art.h
          const paint = tinted.getContext('2d')!
          paint.drawImage(this.effects, sx, sy, art.w, art.h, 0, 0, art.w, art.h)
          const pixels = paint.getImageData(0, 0, art.w, art.h),
            index = hud.spriteColors[frame.palette]
          for (let i = 0; i < pixels.data.length; i += 4)
            for (let channel = 0; channel < 3; channel++)
              pixels.data[i + channel] *= textures.palette[index * 4 + channel] / 255
          paint.putImageData(pixels, 0, 0)
          this.tintedEffects.set(key, tinted)
        }
        ctx.drawImage(tinted, x, y)
      }
    }
  }

  dispose() {
    this.land.visible = false
    this.map.dispose()
    this.map.image = { data: new Uint8Array(0), width: 0, height: 0 }
    this.atlas = undefined
    this.markers.material.map!.dispose()
    for (const object of [this.land, this.stars, this.markers]) {
      object.geometry.dispose()
      object.material.dispose()
    }
  }
}
