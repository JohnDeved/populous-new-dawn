/** Everything that a mod needs a name for: `import('../types.ts').Api` in a comment is enough. */
export type * from '../app/parts.ts'
export type { Game, Mod } from '../bridge/game.ts'
export type {
  FunctionName,
  Functions,
  GlobalName,
  Globals,
  RecordName,
  Records,
} from '../bridge/names.ts'
export type { EventName, Listener } from '../bridge/events.ts'
/** `RuleHook` is its old name. */
export type { EngineHook, EngineHook as RuleHook } from '../bridge/hooks.ts'
export type { Item } from '../app/interface/items.ts'
