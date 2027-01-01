import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyPress, KeyRow, KeySets, Mods, OwnKeys, Setting, Settings } from '../../parts.ts'
import { ModList } from '../mods/page.tsx'
import { presetOf, type Presets, setPreset } from './presets.ts'
import {
  Button,
  Dropdown,
  Heading,
  KeyField,
  List,
  Row,
  Slider,
  Sure,
  Switch,
  Tabs,
  Text,
  Window,
} from '../parts/parts.tsx'

/** The order of our pages. Those of mods come behind them. */
const PAGES = ['Game', 'Controls', 'Graphics', 'Sound', 'Mods']
/**
 * Pages with something at their end: a way to report a bug, and the player's own keys. And those with
 * something at their top: the looks, and the list of mods.
 */
const [GAME, CONTROLS, GRAPHICS, , MODS] = PAGES as [string, string, string, string, string]

interface Given {
  settings: Settings
  /** The looks of the page Graphics. */
  presets: Presets
  ownKeys: OwnKeys
  mods: Mods
  /** A mission runs: the window leaves the world free. */
  beside: boolean
  onClose(): void
  /** Opens the window for a report. */
  onReport?: (() => void) | undefined
}

/** The page that was open last. */
let last = PAGES[0]!

/** Everything that somebody has added to the settings, by page and heading. */
export function SettingsPage(given: Given) {
  const { settings, presets, ownKeys, mods, beside, onClose, onReport } = given
  const [chosen, setChosen] = useState(last)
  /** Counts the changes. Each may show or hide others, so all are drawn. */
  const [, setCount] = useState(0)
  const all = useSyncExternalStore(
    useCallback(
      tell =>
        settings.on(() => {
          setCount(count => count + 1)
          tell()
        }),
      [settings]
    ),
    () => settings.all
  )
  const shown = all.filter(({ shown: isShown }) => !isShown || isShown(settings.get))
  const ours = PAGES.filter(name => !mods.rests || name !== MODS)
  const pages = [...new Set([...ours, ...shown.map(({ page }) => page)])]
  const page = pages.includes(chosen) ? chosen : pages[0]!
  const groups = Map.groupBy(
    shown.filter(one => one.page === page),
    ({ group }) => group
  )

  function open(name: string) {
    last = name
    setChosen(name)
  }
  function reset(which: readonly Setting[], keys: boolean) {
    for (const { name, standard } of which) settings.set(name, standard)
    if (keys) ownKeys.reset()
    setCount(count => count + 1)
  }
  return (
    <Window place={beside ? 'left' : 'middle'} onClose={onClose}>
      <Tabs pages={pages} open={page} onOpen={open} />
      <List key={page}>
        {page === GRAPHICS && <Look {...{ settings, presets }} />}
        {page === CONTROLS && ownKeys.sets && <Habit {...{ settings }} sets={ownKeys.sets} />}
        {page === MODS && <ModList {...{ mods }} />}
        {[...groups].map(([group, members]) => (
          <section key={group ?? ''}>
            {group && <Heading>{group}</Heading>}
            {members.map(setting => (
              <One key={setting.name} {...{ settings, setting }} />
            ))}
          </section>
        ))}
        {page === CONTROLS && (
          <Keys {...{ ownKeys, settings }} draw={() => setCount(count => count + 1)} />
        )}
        {page === GAME && onReport && (
          <section>
            <Heading>Help</Heading>
            <Row label="Something is wrong">
              <Button onClick={onReport}>Report a Bug</Button>
            </Row>
          </section>
        )}
        <div className="pop-buttons">
          <Button
            onClick={() =>
              reset(
                shown.filter(one => one.page === page),
                page === CONTROLS
              )
            }
          >
            Reset page
          </Button>
          <Sure onClick={() => reset(shown, true)}>Reset all</Sure>
        </div>
      </List>
      <footer>
        <Button onClick={onClose}>Back</Button>
      </footer>
    </Window>
  )
}

function One({ settings, setting }: { settings: Settings; setting: Setting }) {
  const { name, label, hint, choices, range } = setting
  const missing = setting.missing?.()
  const given = {
    value: settings.get(name),
    onChange: (value: unknown) => settings.set(name, value),
    disabled: missing !== undefined,
  }
  return (
    <Row {...{ label, hint, missing }}>
      {choices ? (
        <Dropdown choices={choices} {...given} />
      ) : range ? (
        <Slider {...range} {...given} />
      ) : (
        <Switch {...given} />
      )}
    </Row>
  )
}

/** The file of keys, as version 1.5 looks for it. */
const FILE = 'key_def.json'
/** What the player has made himself has no name among the looks. */
const OWN = 'Own'
function Look({ settings, presets }: Pick<Given, 'settings' | 'presets'>) {
  const now = presetOf(settings, presets)
  const names = Object.keys(presets)
  const all = now ? names : [...names, OWN]
  return (
    <Row label="Look" hint="Several of the settings below at once.">
      <Dropdown
        value={now ?? OWN}
        choices={all.map(name => [name, name] as const)}
        onChange={name => name !== OWN && setPreset(settings, presets, name)}
      />
    </Row>
  )
}

/** What the hands of a player know: the camera and the keys at once. */
const HABITS = { Stonehead: false, 'Version 1.5': true } as const
function Habit({ settings, sets }: { settings: Settings; sets: KeySets }) {
  const [gone, setGone] = useState<readonly string[]>([])
  const [ours, theirs] = sets.names
  const isSame = (isOld: boolean) =>
    sets.now === (isOld ? theirs : ours) &&
    // Only 2D-HD has another one
    (settings.get('2d-hd') === 'off' || settings.get('original camera') === isOld)
  const now = Object.entries(HABITS).find(([, isOld]) => isSame(isOld))?.[0] ?? OWN
  function choose(name: string) {
    const isOld = HABITS[name as keyof typeof HABITS]
    if (isOld === undefined) {
      if (now === OWN) return
      const own = sets.bringOwn()
      setGone(own.gone)
      settings.set('original camera', own.camera)
      return settings.set('original keys', sets.isOriginal)
    }
    setGone(sets.choose((isOld ? theirs : ours)!, settings.get('original camera') === true))
    settings.set('original camera', isOld)
    // The last one draws the page with the new keys
    settings.set('original keys', isOld)
  }
  return (
    <>
      <Row
        label="Play as in"
        hint="Camera and keys at once. Version 1.5 is the one of the community, with the camera of 1998."
      >
        <Dropdown
          value={now}
          choices={[...Object.keys(HABITS), ...(now === OWN || sets.hasOwn ? [OWN] : [])].map(
            name => [name, name] as const
          )}
          onChange={choose}
        />
      </Row>
      {gone.length > 0 && <Text small>These keys are gone: {gone.join(', ')}</Text>}
    </>
  )
}

/** `draw`: all anew. Another one may have got the key that was free, and the row at the top can say something else. */
function Keys({ ownKeys, settings, draw }: Pick<Given, 'ownKeys' | 'settings'> & { draw(): void }) {
  const { sets } = ownKeys
  const groups = Map.groupBy(ownKeys.list(), ({ group }) => group ?? 'Keys of mods')
  const all = [...groups].map(([group, members]) => (
    <section key={group}>
      <Heading>{group}</Heading>
      {members.map(row => (
        <KeyRowOf key={row.action} {...{ ownKeys, row, draw }} />
      ))}
    </section>
  ))
  return (
    <>
      {sets && <Sets {...{ sets, settings, draw }} />}
      {all}
    </>
  )
}

/** All keys at once: the sets to choose from, and the file that version 1.5 of the community has too. */
function Sets({ sets, settings, draw }: { sets: KeySets; settings: Settings; draw(): void }) {
  const [said, setSaid] = useState<readonly string[]>([])
  const input = useRef<HTMLInputElement>(null)
  /** The row above says the same. */
  function done() {
    settings.set('original keys', sets.isOriginal)
    draw()
  }
  function save() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([sets.save()], { type: 'application/json' }))
    link.download = FILE
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  async function open(file: File) {
    const left = sets.open(await file.text().catch(() => ''))
    if (!left) return setSaid(['This is no key file of version 1.5.'])
    done()
    setSaid(left.length ? ['These keys could not be taken:', ...left] : ['All keys are taken.'])
  }
  const { now, names } = sets
  /** Who has the keys of 1.5 wants its camera too, and that is another row. */
  const hasOtherCamera =
    sets.isOriginal && settings.get('2d-hd') !== 'off' && !settings.get('original camera')
  return (
    <section>
      <Heading>All keys</Heading>
      <Row label="Set of keys">
        <Dropdown
          value={now ?? OWN}
          choices={[...names, ...(now && !sets.hasOwn ? [] : [OWN])].map(
            name => [name, name] as const
          )}
          onChange={name => {
            if (name === OWN && !now) return
            const gone =
              name === OWN
                ? sets.bringOwn().gone
                : sets.choose(name, settings.get('original camera') === true)
            done()
            setSaid(gone.length ? ['These keys are gone:', ...gone] : [])
          }}
        />
      </Row>
      <Row
        label="Key file"
        hint="The file key_def.json of version 1.5, where it lies in the folder SAVE. Give yours to others, or take theirs."
      >
        <div className="pop-halves">
          <Button onClick={save}>Save</Button>
          <Button onClick={() => input.current!.click()}>Open</Button>
          <input
            ref={input}
            type="file"
            hidden
            accept=".json"
            onChange={({ target }) => {
              if (target.files?.[0]) void open(target.files[0])
              // The same one once more is a change too
              target.value = ''
            }}
          />
        </div>
      </Row>
      {hasOtherCamera && (
        <Text small>The camera of 1998 and 1.5 is the first choice on this page.</Text>
      )}
      {said.map(line => (
        <Text key={line} small>
          {line}
        </Text>
      ))}
    </section>
  )
}

/** The words of a key, always in the same order. */
const inOrder = (words: unknown[]) => words.filter(Boolean).toSorted().join('+')
/** In words, or nothing if it is no key of the list, such as Esc. */
function userOf(ownKeys: OwnKeys, { code, key, ctrlKey, altKey, shiftKey, metaKey }: KeyPress) {
  const own = /^[a-z]$/i.test(key) ? key.toUpperCase() : code.replace(/^(Key|Digit)/, '')
  const held = [(ctrlKey || metaKey) && 'Ctrl', altKey && 'Alt', shiftKey && 'Shift']
  const wanted = inOrder([...held, own])
  const found = ownKeys
    .list()
    .find(row => [row.key, row.second].some(one => one && inOrder(one.split('+')) === wanted))
  return found ? `This key is for: ${found.name}` : ''
}

/** The key of an action, and a second one below it. The small + asks for that. */
function KeyRowOf({
  ownKeys,
  row: { action, name, key, second },
  draw,
}: {
  ownKeys: OwnKeys
  row: KeyRow
  draw(): void
}) {
  const [asks, setAsks] = useState(false)
  /** Who has the key that he could not have. */
  const [user, setUser] = useState('')
  const given = (isSecond: boolean) => ({
    onKey(event: KeyPress) {
      const done = ownKeys.change(action, event, isSecond)
      setUser(done ? '' : userOf(ownKeys, event))
      if (done) draw()
      return done
    },
    onRest() {
      setUser('')
      if (isSecond) setAsks(false)
    },
    onClear() {
      ownKeys.clear(action, isSecond)
      draw()
    },
  })
  return (
    <Row label={name} hint={user || undefined}>
      <div className="pop-both">
        <KeyField value={key} {...given(false)} />
        {second || asks ? (
          <KeyField value={second} waitsAtOnce={asks} {...given(true)} />
        ) : (
          key && <Button onClick={() => setAsks(true)}>+</Button>
        )}
      </div>
    </Row>
  )
}
