import { outputStruct } from 'three/tsl'
import type {
  Node,
  Object3D,
  OrthographicCamera,
  RenderTarget,
  Scene,
  WebGPURenderer,
} from 'three/webgpu'

/** A colour of the palette as light. */
export const toLight = (colour: Node<'vec3'>): Node<'vec3'> =>
  colour.mul(colour.mul(colour.mul(0.305306).add(0.682171)).add(0.012523))

/** What a shader writes into two pictures at once. It has to stand last, outside of any function. */
export const both = (one: Node<'vec4'>, two: Node<'vec4'>): Node<'vec4'> =>
  outputStruct(one, two) as unknown as Node<'vec4'>

/** Builds the shaders of what is drawn into this target, before the first picture needs them. */
export async function compile(
  renderer: WebGPURenderer,
  what: Object3D,
  camera: OrthographicCamera,
  target: RenderTarget
): Promise<void> {
  renderer.setRenderTarget(target)
  const done = renderer.compileAsync(what as Scene, camera)
  renderer.setRenderTarget(null)
  await done
}
