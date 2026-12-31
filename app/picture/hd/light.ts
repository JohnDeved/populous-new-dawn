import { outputStruct, positionGeometry, vec4 } from 'three/tsl'
import {
  type Node,
  NodeMaterial,
  type Object3D,
  type OrthographicCamera,
  QuadMesh,
  type RenderTarget,
  RGBFormat,
  type Scene,
  UnsignedInt101111Type,
  type WebGPURenderer,
} from 'three/webgpu'

/** A colour of the palette as light. */
export const toLight = (colour: Node<'vec3'>): Node<'vec3'> =>
  colour.mul(colour.mul(colour.mul(0.305306).add(0.682171)).add(0.012523))

/** Light without opacity in half the memory, where the card can draw into it. */
export const lightFormat = ({ backend }: WebGPURenderer): object => {
  const { device } = backend as { device?: GPUDevice }
  if (device && !device.features.has('rg11b10ufloat-renderable')) return {}
  return { format: RGBFormat, type: UnsignedInt101111Type }
}

/** What a shader writes into two pictures at once. It has to stand last, outside of any function. */
export const both = (one: Node<'vec4'>, two: Node<'vec4'>): Node<'vec4'> =>
  outputStruct(one, two) as unknown as Node<'vec4'>

/** Is a pixel of the world sky, by the second number of its second picture? That is -1 there, and less is wet: see mirror.ts. */
export const isSky = (shine: Node<'float'>): Node<'bool'> =>
  shine.lessThan(-0.5).and(shine.greaterThan(-1.02))
/** The disc of sun and moon has this number, below 0. It is sky for all but the last step, which would find stars in the face of the moon. */
export const STARLESS = 1.01

/**
 * Lies over a whole target. Draw it with `render` of the renderer: its own would take another shader than
 * the one that `compile` has built.
 */
export function covering(colour: Node<'vec4'>): QuadMesh {
  const material = new NodeMaterial()
  material.depthTest = material.depthWrite = false
  material.vertexNode = vec4(positionGeometry.xy, 0, 1)
  material.fragmentNode = colour
  return new QuadMesh(material)
}

/** So many pixels before the edge of the control panel are drawn, for what reads beside its place. */
export const BESIDE = 4

/** Nothing of the world is seen under the control panel, up to `left` as a part of the picture. It is not drawn. */
export function cut(target: RenderTarget, left: number): void {
  const from = Math.max(Math.floor(target.width * left) - BESIDE, 0)
  target.scissorTest = from > 0
  target.scissor.set(from, 0, target.width - from, target.height)
}

/** Builds the shaders of what is drawn into this target, before the first picture needs them. */
export async function compile(
  renderer: WebGPURenderer,
  what: Object3D,
  camera: OrthographicCamera,
  target: RenderTarget
): Promise<void> {
  const { depth } = renderer
  renderer.setRenderTarget(target)
  // It asks here and not the target, and then builds shaders that no picture can use
  renderer.depth = target.depthBuffer
  const done = renderer.compileAsync(what as Scene, camera)
  renderer.setRenderTarget(null)
  renderer.depth = depth
  await done
}
