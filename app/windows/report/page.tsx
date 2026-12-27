import { useEffect, useState } from 'react'
import type { Report } from '../../parts.ts'
import { Button, Heading, List, Row, Select, Switch, Text, Words, Window } from '../parts/parts.tsx'

interface Given {
  report: Report
  /** A mission runs: the window leaves the world free. */
  beside: boolean
  /** It is there, and it is gone. */
  onShown(): void
  onGone(): void
}

/** Asks what is wrong, and then says where the file goes. */
export function ReportPage({ report, beside, onShown, onGone }: Given) {
  const { kinds, stopped, complaint, content, mods } = report
  const [, setCount] = useState(0)
  const [state, setState] = useState<'open' | 'works' | 'failed'>('open')
  const [name, setName] = useState('')
  useEffect(() => {
    onShown()
    return onGone
  }, [onShown, onGone])
  function change(what: Partial<typeof complaint>) {
    // It outlives the window
    Object.assign(complaint, what)
    setCount(count => count + 1)
  }
  function save() {
    setState('works')
    report.save().then(
      made => {
        setName(made)
        setState('open')
      },
      () => setState('failed')
    )
  }
  const ways = stopped?.ways.map(([label, go]) => (
    <Button key={label} onClick={go}>
      {label}
    </Button>
  ))
  return (
    <Window
      place={beside ? 'left' : 'middle'}
      title={stopped ? 'The game has stopped' : 'Report a Bug'}
      onClose={report.close}
    >
      <List key={name}>
        {name ? (
          <Sent {...{ report, name }} />
        ) : (
          <>
            {stopped && <Text>{stopped.error}</Text>}
            <Row label="What is it?">
              <Select value={complaint.kind} choices={kinds} onChange={kind => change({ kind })} />
            </Row>
            <Row label="Visible right now">
              <Switch value={complaint.visible} onChange={visible => change({ visible })} />
            </Row>
            <Heading>What is wrong, and what did you do before?</Heading>
            <Words value={complaint.words} onChange={words => change({ words })} />
            <Text small>{content}</Text>
            {mods && <Text small>{mods}</Text>}
            {state === 'failed' && <Text>The report could not be made. Please try it again.</Text>}
          </>
        )}
      </List>
      <footer>
        {!name && (
          <Button onClick={save} disabled={state === 'works'}>
            {state === 'works' ? 'Please wait' : 'Save the report'}
          </Button>
        )}
        {ways ?? <Button onClick={report.close}>Back</Button>}
      </footer>
    </Window>
  )
}

function Sent({ report, name }: { report: Report; name: string }) {
  const [copied, setCopied] = useState('Copy the ID')
  return (
    <>
      <Text>Saved as {name}.</Text>
      <Text>Please send this file on Discord.</Text>
      <div className="pop-buttons">
        <Button onClick={() => void window.open(report.address, '_blank', 'noopener,noreferrer')}>
          Open Discord
        </Button>
        <Button
          onClick={() =>
            void report.copyId().then(
              () => setCopied('Copied'),
              () => setCopied(report.address.split('/').at(-1)!)
            )
          }
        >
          {copied}
        </Button>
      </div>
    </>
  )
}
