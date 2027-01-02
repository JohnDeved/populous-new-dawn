import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import type {
  Habits,
  KeyPress,
  KeyRow,
  KeySets,
  Mods,
  OwnKeys,
  Setting,
  Settings,
} from '../../parts.ts'
import { ModList } from '../mods/page.tsx'
import { hasPlainLetters } from '../parts/art.ts'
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

/** Why all is in the letters of the browser. */
const PLAIN_LETTERS =
  'Your browser does not let this page use the letters of the game. In Firefox it is in Settings, Fonts, Advanced: "Allow pages to choose their own fonts". An add-on can do it too.'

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
    if (keys) ownKeys.sets?.keep(habitsOf(settings))
    for (const { name, standard } of which) settings.set(name, standard)
    // Behind "Move with": each of its two has camera keys of its own
    if (keys) ownKeys.reset()
    setCount(count => count + 1)
  }
  return (
    <Window place={beside ? 'left' : 'middle'} onClose={onClose}>
      <Tabs pages={pages} open={page} onOpen={open} />
      <List key={page}>
        {page === GAME && hasPlainLetters() && <Text small>{PLAIN_LETTERS}</Text>}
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
    <Row {...{ label, missing }} hint={typeof hint === 'function' ? hint(given.value) : hint}>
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

/** What he has made himself now, and before that. */
const OWNS = [OWN, 'Own before', 'Own before that', 'Own long ago']
/** What of his own there is to choose. If he has own ones now, those that are kept come behind them. */
function ownsOf({ kept }: KeySets, hasOwn: boolean) {
  const before = Number(hasOwn)
  return {
    names: OWNS.slice(0, before + kept),
    /** Which of the kept ones this is. Below 0: what he has now. */
    placeOf: (name: string) => OWNS.indexOf(name) - before,
  }
}
const habitsOf = (settings: Settings): Habits => ({
  camera: settings.get('original camera') === true,
  wheel: settings.get('wheel zoom') === true,
})

/** What the hands of a player know: the camera, the wheel and the keys at once. */
const HABITS = { Stonehead: false, 'Version 1.5': true } as const
function Habit({ settings, sets }: { settings: Settings; sets: KeySets }) {
  const [said, setSaid] = useState<readonly string[]>([])
  /** The last choice has changed this about the wheel. */
  const [turned, setTurned] = useState<boolean>()
  const [ours, theirs] = sets.names
  const zooms = habitsOf(settings).wheel
  const isSame = (isOld: boolean) =>
    sets.now === (isOld ? theirs : ours) &&
    zooms === !isOld &&
    // Only 2D-HD has another one
    (settings.get('2d-hd') === 'off' || settings.get('original camera') === isOld)
  const now = Object.entries(HABITS).find(([, isOld]) => isSame(isOld))?.[0] ?? OWN
  const owns = ownsOf(sets, now === OWN)
  function choose(name: string) {
    const isOld = HABITS[name as keyof typeof HABITS]
    const before = habitsOf(settings)
    if (isOld === undefined && owns.placeOf(name) < 0) return
    const own = isOld === undefined ? sets.bringOwn(owns.placeOf(name), before) : undefined
    const gone = own?.gone ?? sets.choose((isOld ? theirs : ours)!, before)
    setSaid([
      ...(isOld ? ['How much you see is View on the page Graphics: 150 % is 1280 x 720.'] : []),
      ...(gone.length ? [`These keys are gone: ${gone.join(', ')}`] : []),
    ])
    settings.set('original camera', own?.habits.camera ?? isOld)
    const wheel = own?.habits.wheel ?? !isOld
    setTurned(wheel === zooms ? undefined : wheel)
    settings.set('wheel zoom', wheel)
    // The last one draws the page with the new keys
    settings.set('original keys', sets.isOriginal)
  }
  return (
    <>
      <Row
        label="Play as in"
        hint="Camera, wheel and keys at once. Version 1.5 is the one of the community, with the camera of 1998. Your own keys stay in this list."
      >
        <Dropdown
          value={now}
          choices={[...Object.keys(HABITS), ...owns.names].map(name => [name, name] as const)}
          onChange={choose}
        />
      </Row>
      {said.map(line => (
        <Text key={line} small>
          {line}
        </Text>
      ))}
      {turned === zooms && (
        <Text small>
          {zooms
            ? 'The wheel zooms again. The switch for it is below, under Mouse.'
            : 'The wheel no longer zooms. The switch for it is below, under Mouse.'}
        </Text>
      )}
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
    const opened = sets.open(await file.text().catch(() => ''), habitsOf(settings))
    if (!opened) return setSaid(['This is no key file of version 1.5, or a comma in it is wrong.'])
    const { left, wrong } = opened
    done()
    setSaid([
      'Your keys are loaded.',
      ...(wrong
        ? [
            `${wrong} stood in the wrong list, where version 1.5 does not find them. Save puts them right.`,
          ]
        : []),
      ...(left.length ? ['But not these. They stay in the file:', ...left] : []),
    ])
  }
  const { now, names } = sets
  const owns = ownsOf(sets, !now)
  /** Who has the keys of 1.5 may want its camera too. */
  const hasOtherCamera =
    sets.isOriginal && settings.get('2d-hd') !== 'off' && !settings.get('original camera')
  return (
    <section>
      <Heading>All keys</Heading>
      <Row label="Set of keys">
        <Dropdown
          value={now ?? OWN}
          choices={[...names, ...owns.names].map(name => [name, name] as const)}
          onChange={name => {
            const isSet = names.includes(name)
            if (!isSet && owns.placeOf(name) < 0) return
            const habits = habitsOf(settings)
            const gone = isSet
              ? sets.choose(name, habits)
              : sets.bringOwn(owns.placeOf(name), habits).gone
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
        <Text small>"Play as in" at the top brings the camera of 1998 and 1.5 too.</Text>
      )}
      {said.map(line => (
        <Text key={line} small>
          {line}
        </Text>
      ))}
    </section>
  )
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
  /** Why he could not have the key, or from whom he has taken it. */
  const [said, setSaid] = useState<string>()
  const given = (isSecond: boolean) => ({
    onKey(event: KeyPress) {
      const user = ownKeys.userOf(event, action)
      const done = ownKeys.change(action, event, isSecond)
      const others = done ? ownKeys.othersOn(event, action) : []
      const has = user ?? ownKeys.whoHears(event, action)[0]
      if (!done) setSaid(has ? `This key is for: ${has}` : 'This key cannot be had.')
      else if (others.length)
        setSaid(`Also on this key: ${others.join(', ')}. It does what fits at the moment.`)
      else setSaid(user && user !== name ? `It was the key of: ${user}` : undefined)
      if (done) draw()
      return done
    },
    onRest() {
      // What he has given up. That he has taken a key from somebody stays
      setSaid(now => (now?.startsWith('This') ? undefined : now))
      if (isSecond) setAsks(false)
    },
    onClear() {
      ownKeys.clear(action, isSecond)
      draw()
    },
  })
  return (
    <Row label={name} hint={said}>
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
