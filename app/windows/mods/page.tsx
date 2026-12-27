import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ModInfo, Mods, ModState } from '../../parts.ts'
import { Button, Field, Heading, List, Row, Switch, Text, Window } from '../parts/parts.tsx'

/** All mods with their switches, and the ways to add one. On the page Mods of the settings. */
export function ModList({ mods }: { mods: Mods }) {
  const all = useSyncExternalStore(mods.on, () => mods.all)
  const [address, setAddress] = useState('')
  const [problem, setProblem] = useState('')
  const say = useCallback(
    (error: unknown) => setProblem(error instanceof Error ? error.message : String(error)),
    []
  )
  useEffect(() => {
    mods.look().catch(say)
  }, [mods, say])

  function add(from: Parameters<Mods['add']>[0]) {
    setProblem('')
    mods.add(from).then(() => setAddress(''), say)
  }
  return (
    <section>
      {all.map(one => (
        <One key={one.info.id} {...{ mods, one }} />
      ))}
      <Heading>Add a mod</Heading>
      <Row label="Address" hint="Of its mod.json or of a zip file.">
        <Field
          value={address}
          onChange={setAddress}
          onEnter={() => address && add(address)}
          placeholder="https://"
        />
      </Row>
      <div className="pop-buttons">
        <Button disabled={!address} onClick={() => add(address)}>
          Add address
        </Button>
        <Pick onFiles={add}>Zip file</Pick>
        <Pick folder onFiles={add}>
          Folder
        </Pick>
      </div>
      {problem && <Text>{problem}</Text>}
    </section>
  )
}

function One({ mods, one }: { mods: Mods; one: ModState }) {
  const { info, on, problem, added, missions } = one
  const { id, name, version, by, about } = info
  const words = [`${version}${by ? ` by ${by}` : ''}.`, about, problem && `Off: ${problem}.`]
  return (
    <>
      <Row label={name} hint={words.filter(Boolean).join(' ')}>
        <Switch value={on} onChange={now => mods.set(id, now)} />
      </Row>
      {one.runs &&
        Object.entries(missions).map(([number, title]) => (
          <Row key={number} label={title} hint={`Mission ${number} of ${name}.`}>
            <Button onClick={() => mods.play(Number(number))}>Play</Button>
          </Row>
        ))}
      {added && (
        <div className="pop-buttons">
          <Button onClick={() => mods.remove(id)}>{`Remove ${name}`}</Button>
        </div>
      )}
    </>
  )
}

function Pick({
  folder = false,
  onFiles,
  children,
}: {
  folder?: boolean
  onFiles(files: readonly File[]): void
  children: string
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        {...(folder ? { webkitdirectory: '' } : { accept: '.zip' })}
        onChange={({ target }) => {
          if (target.files?.length) onFiles([...target.files])
          // The same one once more is a change too
          target.value = ''
        }}
      />
      <Button onClick={() => input.current!.click()}>{children}</Button>
    </>
  )
}

/** The question before a mod from somewhere else comes in. */
export function Ask({
  info,
  from,
  hasCode,
  onAnswer,
}: {
  info: ModInfo
  from: string
  hasCode: boolean
  onAnswer(answer: boolean): void
}) {
  const { name, version, by, about } = info
  return (
    <Window title="Add this mod?" onClose={() => onAnswer(false)}>
      <List>
        <Heading>{name}</Heading>
        <Text>{`Version ${version}${by ? ` by ${by}` : ''}, from ${from}.`}</Text>
        {about && <Text>{about}</Text>}
        <Text>
          {hasCode
            ? 'It is a program. It can do whatever this page can: read and delete your saved games, and send data over the network. Nobody has checked it. Add it only if you trust who made it.'
            : 'It has no program, only files that take the place of those of the game.'}
        </Text>
      </List>
      <footer>
        <Button onClick={() => onAnswer(true)}>Add</Button>
        <Button onClick={() => onAnswer(false)}>No</Button>
      </footer>
    </Window>
  )
}
