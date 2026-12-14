import native from './original-messages.json' with { type: 'json' }
import { browserPosition } from './world-coordinates.ts'

export type CampaignMessage = {
  age: number
  position: number
  serial: number
  /** Separate script-visible override of the native 16-bit slot serial. */
  nativeId?: number
  stringId: number
  flags: number
  height: number
  speed: number
  lifetime: number
  view?: { cell: number; payload: number }
}
export type MessageState = {
  slots: (CampaignMessage | null)[]
  nextSerial: number
  tutorialHistory?: number
}
export const createMessages = (): MessageState => ({ slots: Array(32).fill(null), nextSerial: 0 })

// 00430bd0 samples the current viewport once per allocation. A save owns
// each tab's normalized height. The live viewport belongs to the player
// viewing it, so it must neither be cloned nor stored with the slots.
const viewportHeights = new WeakMap<MessageState, () => number>()
export function attachMessageViewport(state: MessageState, height?: () => number) {
  if (height) viewportHeights.set(state, height)
}

export const PAUSED_MANA_HINT_STRING_ID = 1187
export const REINCARNATION_HINT_STRING_ID = native.reincarnationHint.stringId
export function messageText(stringId: number) {
  if (stringId === PAUSED_MANA_HINT_STRING_ID) return native.pausedManaHint.text
  if (stringId === REINCARNATION_HINT_STRING_ID) return native.reincarnationHint.text
  return Object.values(native.messages).find(m => m.stringId === stringId)?.text ?? ''
}

// 00431bb0 marks the one-shot notification for removal on the next 004314c0
// visit. Bit 2 is a draw signal in the original, an open request on the web.
export function closeReincarnationHint(message: CampaignMessage) {
  if (message.stringId !== REINCARNATION_HINT_STRING_ID || (message.flags & 0x201) !== 0x201)
    return false
  message.flags = (message.flags & ~2) | 8
  return true
}
export function messageIcon(message: CampaignMessage) {
  // 0x499e31 creates the Mana reminder with profile 3, then clears replacement flag 1.
  // 0x49fe22 draws profile 3's sprite 174 regardless. Its saved identifiers survive that flag edit.
  const manaReminder = message.stringId === PAUSED_MANA_HINT_STRING_ID && message.nativeId === -255
  return message.flags & 1 || manaReminder ? '/original/message.png' : '/original/message-type1.png'
}
export const messageViewPoint = (message: CampaignMessage) =>
  message.view
    ? browserPosition({
        x: (((message.view.cell & 254) + 1) << 8) & 65535,
        y: (((message.view.cell >> 8) & 254) + 1) << 8,
      })
    : null
export function messageStringId(number: number) {
  const message = (native.messages as Record<number, { stringId: number }>)[number]
  if (!message) throw new RangeError(`Unimported campaign message ${number}`)
  return message.stringId
}

// Slot search is shared with callers that fail closed on saturation.
export function findMessageSlot(state: MessageState) {
  let slot = state.slots.indexOf(null)
  if (slot < 0) {
    let oldest = 0
    for (let i = 0; i < state.slots.length; i++) {
      const message = state.slots[i]!
      if (message.flags & 1 && message.age > oldest) {
        oldest = message.age
        slot = i
      }
    }
  }
  return slot
}

// 0x430bd0 / 0x430e40, imported type-3 and Mission 2 type-1 profiles.
export function addMessage(
  state: MessageState,
  stringId: number,
  drawRandom: () => number,
  screenHeight = viewportHeights.get(state)?.() ?? 480,
  type: 1 | 3 = 3
) {
  const slot = findMessageSlot(state)
  if (slot < 0) throw new Error('No aged notification can be replaced')
  if (type === 1) {
    const prior = state.slots.findIndex(message => message && !(message.flags & 1))
    if (prior >= 0) state.slots[prior] = null
  }
  const defaults = type === 1 ? native.type1 : native.defaults,
    speed = Math.trunc((defaults.speed << 16) / 480)
  let height = Math.trunc((defaults.height << 16) / 480)
  if (
    Math.trunc(((Math.imul(screenHeight, height) + Math.trunc(screenHeight / 2)) | 0) / 65536) & 1
  )
    height += 0x88
  const message: CampaignMessage = {
    age: 0,
    position: 0,
    serial: state.nextSerial,
    stringId: stringId & 65535,
    flags: defaults.flags | 0x10,
    lifetime: defaults.lifetime,
    height,
    speed: speed + (drawRandom() % Math.trunc(speed / 2)),
  }
  state.nextSerial = (state.nextSerial + 1) & 65535
  state.slots[slot] = message
  return slot
}

function orderedMessages(state: MessageState) {
  return state.slots
    .map((message, slot) => ({ message, slot }))
    .filter((entry): entry is { message: CampaignMessage; slot: number } => !!entry.message)
    .sort((a, b) => b.message.age - a.message.age || a.slot - b.slot)
    .map(entry => entry.message)
}

// 00431040 pins the last message and linearly probes occupied slots for
// each earlier expiry. This consumes count-1 presentation draws.
export function staggerMessageExpiry(state: MessageState, draw: () => number) {
  const messages = orderedMessages(state),
    count = messages.length
  if (!count) return
  const delays = new Uint8Array(count)
  delays[count - 1] = count
  for (let i = 1; i < count; i++) {
    let slot = draw() % (count - i)
    while (delays[slot]) slot = (slot + 1) % count
    delays[slot] = i
  }
  for (const [index, message] of messages.entries()) message.lifetime = 3 * delays[index]
}

// 0x431a80 / 0x431c40, type 3. The native list is oldest-first, with slot
// order breaking equal-age ties; each presentation visit accelerates downward.
export function stepMessages(state: MessageState, rebound = () => {}) {
  for (let slot = 0; slot < state.slots.length; slot++) {
    const message = state.slots[slot]
    if (!message) continue
    if (message.stringId === REINCARNATION_HINT_STRING_ID && message.flags & 8)
      state.slots[slot] = null
    else if (message.lifetime > 0 && --message.lifetime === 0) state.slots[slot] = null
  }
  const messages = orderedMessages(state)
  const damp = (speed: number) => Math.trunc(Math.imul(speed, 100) / 256)
  for (let i = 0; i < messages.length; i++) {
    const message = messages[i]
    message.position = (message.position + message.speed) | 0
    message.flags &= ~0x40000
    if (message.speed > 0) {
      const target = (i ? messages[i - 1].position : 0x10000) - message.height
      if (message.position >= target) {
        message.flags |= 0x80000
        message.position = target
        if (message.speed > 0x555) {
          let gap = i - 1
          while (gap >= 0) {
            const boundary = gap ? messages[gap - 1].position : 0x10000
            if (boundary - messages[gap].height > messages[gap].position) break
            gap--
          }
          if (gap >= 0) {
            messages[gap].speed = damp(message.speed)
            message.speed = 0
          } else {
            message.speed = -damp(message.speed)
            rebound()
          }
        } else {
          message.speed = 0
          message.flags |= 0x40000
        }
      }
    } else if (message.speed < 0 && i + 1 < messages.length) {
      const target = messages[i + 1].position + messages[i + 1].height
      if (message.position <= target) {
        message.flags |= 0x80000
        message.position = target
        if (message.speed < -0x555) {
          let gap = i + 1
          while (
            gap + 1 < messages.length &&
            messages[gap + 1].position + messages[gap + 1].height >= messages[gap].position
          )
            gap++
          messages[gap].speed = damp(message.speed)
          message.speed = 0
        } else {
          message.speed = 0
          message.flags |= 0x40000
        }
      }
    }
    message.speed = (message.speed + 0x555) | 0
  }
  // 0x4314c0: after motion, consume at most the first oldest pending popup
  // that has reached a collision/settled state. Bit 2 is the transient draw signal
  // set after the popup consumer; the native message renderer clears it on draw.
  for (const message of messages) {
    if (!(message.flags & 0x20000) || !(message.flags & 0xc0000)) continue
    message.flags &= ~0x20000
    if (message.flags & 0x10) message.flags |= 2
    break
  }
}

export const messageTop = (message: CampaignMessage) =>
  Math.trunc((Math.imul(message.position, 480) + 0x8000) / 0x10000)
export const messageHeight = (message: CampaignMessage) =>
  Math.trunc((Math.imul(message.height, 480) + 0x8000) / 0x10000)
// 0x430fe0: type-3 messages have no deletion-history entry.
export function removeMessage(state: MessageState, slot: number) {
  state.slots[slot] = null
}

export function removePausedManaReminder(state: MessageState) {
  for (const [slot, message] of state.slots.entries()) {
    if (message?.nativeId === -255 && message.stringId === PAUSED_MANA_HINT_STRING_ID)
      removeMessage(state, slot)
  }
}
