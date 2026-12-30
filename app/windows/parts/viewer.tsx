import { useState } from 'react'
import type { Game } from '../../../bridge/game.ts'
import type { Windows } from '../../parts.ts'
import type { Given } from '../match/match.ts'
import { createPeople } from '../match/people.ts'
import { pretendRoom, STATES } from '../match/pretend.ts'
import { RoomPage } from '../match/room.tsx'
import { TalkLayer } from '../match/talk.tsx'
import {
  Button,
  Card,
  Choice,
  Dropdown,
  Field,
  Heading,
  KeyField,
  List,
  Row,
  Slider,
  Switch,
  Tabs,
  Text,
  Window,
} from './parts.tsx'

const PAGES = ['All parts', 'Much text', 'Match']
const SIZES = [
  ['small', 'Small'],
  ['large', 'Large'],
] as const
const NOT_HERE = 'Not on this device.'

/** `onMatch`: shows the windows of a match in this state. */
function Viewer({ onClose, onMatch }: { onClose(): void; onMatch(state: string): void }) {
  const [page, setPage] = useState(PAGES[0]!)
  const [on, setOn] = useState(true)
  const [size, setSize] = useState<'small' | 'large'>('small')
  const [part, setPart] = useState(0.4)
  const [key, setKey] = useState('P')
  const [text, setText] = useState('Words')
  return (
    <>
      <Window place="left" title="Window" onClose={onClose}>
        <Tabs pages={PAGES} open={page} onOpen={setPage} />
        <List>
          {page === PAGES[0] ? (
            <>
              <Heading>Heading</Heading>
              <Text>Text, as long as it likes, in lines that fit.</Text>
              <Text small>Small text for what is less important.</Text>
              <Row label="Switch">
                <Switch value={on} onChange={setOn} />
              </Row>
              <Row label="Choice" hint="With a hint below its name.">
                <Choice value={size} choices={SIZES} onChange={setSize} />
              </Row>
              <Row label="Dropdown">
                <Dropdown value={size} choices={SIZES} onChange={setSize} />
              </Row>
              <Row label="Slider">
                <Slider
                  value={part}
                  from={0}
                  to={1}
                  step={0.1}
                  show={value => `${Math.round(100 * value)} %`}
                  onChange={setPart}
                />
              </Row>
              <Row label="KeyField">
                <KeyField
                  value={key}
                  onKey={event => {
                    if (event.key === 'x') return false
                    setKey(event.key)
                    return true
                  }}
                />
              </Row>
              <Row label="Field">
                <Field value={text} onChange={setText} />
              </Row>
              <Row label="Button">
                <Button onClick={() => setPart(0)}>Button</Button>
              </Row>
              <Heading>Missing</Heading>
              <Row label="Switch" missing={NOT_HERE}>
                <Switch value={false} onChange={setOn} disabled />
              </Row>
              <Row label="Choice" missing={NOT_HERE}>
                <Choice value={size} choices={SIZES} onChange={setSize} disabled />
              </Row>
              <Row label="Dropdown" missing={NOT_HERE}>
                <Dropdown value={size} choices={SIZES} onChange={setSize} disabled />
              </Row>
              <Row label="Slider" missing={NOT_HERE}>
                <Slider value={0.4} from={0} to={1} step={0.1} onChange={setPart} disabled />
              </Row>
              <Row label="Button" missing={NOT_HERE}>
                <Button onClick={onClose} disabled>
                  Button
                </Button>
              </Row>
            </>
          ) : page === PAGES[1] ? (
            Array.from({ length: 40 }, (_, i) => <Text key={i}>Line {i + 1}</Text>)
          ) : (
            Object.keys(STATES).map(state => (
              <Row key={state} label={state}>
                <Button onClick={() => onMatch(state)}>Show</Button>
              </Row>
            ))
          )}
        </List>
        <footer>
          <Button onClick={() => setOn(!on)}>Another</Button>
          <Button onClick={onClose}>Back</Button>
        </footer>
      </Window>
      <Card title="Card" buttons={<Button onClick={onClose}>OK</Button>}>
        <Text>A small note in the corner.</Text>
      </Card>
    </>
  )
}

/** Every part in every state: `&parts` in the address. */
export function showParts(windows: Windows): void {
  const open = () => {
    const close = windows.add('parts', () => (
      <Viewer
        onClose={() => close()}
        onMatch={state => {
          close()
          match(state)
        }}
      />
    ))
  }
  function match(name: string) {
    const room = pretendRoom(STATES[name]!)
    const { game } = globalThis as unknown as { game: Game }
    const given: Given = {
      game,
      room,
      people: createPeople(room),
      settings: { get: () => 'Ann' },
      onBack() {
        close()
        open()
      },
    }
    const Page = room.state === 'plays' ? TalkLayer : RoomPage
    const close = windows.add('match', () => <Page {...given} />)
  }
  open()
}
