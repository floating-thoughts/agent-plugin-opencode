/** @jsxImportSource @opentui/solid */
// agent-services in OpenCode's terminal: the /agent-services menu, the dialogs of its questions, the line at the bottom, the panel in
// the sidebar. It holds no text and no setting of its own: all comes from the server plugin over bus.ts, and goes back there.
import type { TuiPluginApi } from '@opencode-ai/plugin/tui'
import type { ScrollBoxRenderable } from '@opentui/core'
import { useTerminalDimensions } from '@opentui/solid'
import { createEffect, createSignal, For, onCleanup, Show, type JSX } from 'solid-js'
import { ACK_MS, pack, seal, unpack, type Column, type Line, type ToServer, type ToTui, type Word } from './bus.ts'

const NAME = 'agent-services'
const SETTLE_MS = 500 // a key typed for the prompt as the dialog opened answers nothing
const PANEL_OPEN = 'agent_services_panel' // in OpenCode's own store of the TUI

type Shown = { id: string; render(close: () => void): JSX.Element; closed?(): void }
type Question = Extract<ToTui, { type: 'question' }>

const tui = async (api: TuiPluginApi) => {
  const theme = () => api.theme.current
  const [lines, setLines] = createSignal<Record<string, Line | null>>({})
  const [panels, setPanels] = createSignal<Record<string, Column[]>>({})
  const runs = new Map<string, ReturnType<typeof setTimeout>>() // what this window asked for, until its answer

  /** The root session on the screen; '' on the home screen. */
  const here = (): string => {
    const at = api.route.current
    let id = at.name === 'session' ? String(at.params!.sessionID) : ''
    for (let up; (up = id && api.state.session.get(id)?.parentID); ) id = up
    return id
  }
  const send = (m: ToServer | { type: 'ack'; id: string; session: string }) =>
    void api.client.tui.publish({ body: pack(m) }).catch(() => undefined)

  // ---------------------------------------------------------------- one dialog at a time, and never over one of OpenCode's

  const waiting: Shown[] = []
  let shown: Shown | null = null
  let again: ReturnType<typeof setTimeout> | undefined
  const next = (): void => {
    clearTimeout(again)
    if (shown || !waiting.length) return
    if (api.ui.dialog.open) return void (again = setTimeout(next, 300))
    const d = shown = waiting.shift()!
    api.ui.dialog.replace(() => d.render(() => api.ui.dialog.clear()), () => { // also when the user presses esc
      if (shown !== d) return
      shown = null
      d.closed?.()
      setTimeout(next, 50)
    })
  }
  const show = (d: Shown): void => { waiting.push(d); next() }
  const withdraw = (id: string): void => {
    const at = waiting.findIndex((d) => d.id === id)
    if (at >= 0) waiting.splice(at, 1)
    else if (shown?.id === id) api.ui.dialog.clear()
  }
  api.lifecycle.onDispose(() => clearTimeout(again))

  /** OpenCode's dialogs set their own size as they open; this one comes after. */
  const wide = (): void => void setTimeout(() => api.ui.dialog.setSize('large'), 1)

  // ---------------------------------------------------------------- the questions

  function question(q: Question): void {
    const { id, session } = q
    let answered = false
    show({
      id,
      closed: () => { if (!answered) send({ type: 'answer', id, session, choice: null }) },
      render: (close) => {
        const since = Date.now()
        const answer = (work: () => void) => {
          if (answered || Date.now() - since < SETTLE_MS) return
          answered = true
          work()
          close()
        }
        const title = `${NAME}: ${q.header}`
        const text = () => <text fg={theme().text} wrapMode="word">{q.text}</text>
        if (q.text.length > 200) wide()
        if (!q.options.length) {
          return <api.ui.DialogPrompt title={title} description={text} placeholder=" " onConfirm={(typed) => {
            const said = typed.trim()
            if (said) answer(() => void seal(said, q.key!).then((sealed) => send({ type: 'answer', id, session, sealed })))
          }} />
        }
        return ( // the select dialog has a one-line title and no text
          <box>
            <box paddingLeft={4} paddingRight={4} paddingBottom={1} gap={1}>
              <text fg={theme().text}><b>{title}</b></text>
              {text()}
            </box>
            <api.ui.DialogSelect title="Your answer" placeholder="Type to filter" options={q.options.map((o) => ({ title: o, value: o }))}
              onSelect={(o) => answer(() => send({ type: 'answer', id, session, choice: o.value }))} />
          </box>
        )
      },
    })
  }

  // ---------------------------------------------------------------- the words of /agent-services

  function run(words: string): void {
    const id = crypto.randomUUID()
    runs.set(id, setTimeout(() => {
      runs.delete(id)
      api.ui.toast({ variant: 'warning', title: NAME, message: 'Its server plugin does not answer. Check that opencode.json lists the plugin too, then restart OpenCode.' })
    }, ACK_MS))
    send({ type: 'run', id, session: here(), words })
    if (words) api.ui.toast({ title: NAME, message: `${words} …`, duration: 2000 })
  }
  const menu = (id: string, words: Word[]): void => show({
    id,
    render: (close) => {
      wide()
      return <api.ui.DialogSelect title={NAME} placeholder="Type to filter" options={words.map((w) => ({ title: w.word, value: w.word, description: w.about, category: w.group }))}
        onSelect={(o) => { close(); run(o.value) }} />
    },
  })
  const result = (id: string, text: string): void => show({
    id,
    render: () => {
      const size = useTerminalDimensions()
      let box: ScrollBoxRenderable
      const go = (by: number, unit: 'absolute' | 'viewport' | 'content') => () => box.scrollBy(by, unit)
      onCleanup(api.keymap.registerLayer({ priority: 1, bindings: [ // OpenCode's own keys would scroll the session and close this
        { key: 'up', cmd: go(-1, 'absolute') }, { key: 'down', cmd: go(1, 'absolute') },
        { key: 'pageup', cmd: go(-0.9, 'viewport') }, { key: 'pagedown', cmd: go(0.9, 'viewport') },
        { key: 'home', cmd: go(-1, 'content') }, { key: 'end', cmd: go(1, 'content') },
      ] }))
      wide()
      return (
        <box paddingLeft={2} paddingRight={2} paddingBottom={1} gap={1}>
          <box flexDirection="row" justifyContent="space-between">
            <text fg={theme().text}><b>{NAME}</b></text>
            <text fg={theme().textMuted} onMouseUp={() => api.ui.dialog.clear()}>esc</text>
          </box>
          <scrollbox maxHeight={Math.max(5, Math.floor(size().height / 2))} ref={(ref) => { box = ref }}>
            <text fg={theme().text} wrapMode="word">{text}</text>
          </scrollbox>
        </box>
      )
    },
  })
  api.keymap.registerLayer({ commands: [{
    namespace: 'palette', name: 'agent_services.open', title: NAME, desc: 'sign-in, status and settings, without the model', category: NAME, slashName: NAME, run: () => run(''),
  }] })

  // ---------------------------------------------------------------- the bus

  api.event.on('tui.command.execute', (e) => {
    const m = unpack(e)
    if (!m) return
    if (m.type === 'line') setLines((all) => ({ ...all, [m.session]: m.line }))
    else if (m.type === 'panel') setPanels((all) => ({ ...all, [m.session]: m.columns }))
    else if (m.type === 'close') withdraw(m.id)
    else if (m.type === 'question' && m.session === here()) {
      send({ type: 'ack', id: m.id, session: m.session })
      question(m)
    } else if (m.type === 'ack') clearTimeout(runs.get(m.id))
    else if (m.type === 'menu' && (m.id ? runs.delete(m.id) : m.session === here())) menu(m.id, m.words)
    else if (m.type === 'result' && runs.delete(m.id)) result(m.id, m.text)
  })

  // ---------------------------------------------------------------- what is always on the screen

  const Bottom = () => {
    const size = useTerminalDimensions()
    createEffect(() => send({ type: 'hello', id: '', session: here() })) // at the start and with each session opened
    const line = () => lines()[here()] ?? lines()['']
    const text = () => {
      const room = size().width - 4 - (line()!.news ? line()!.news!.length + 3 : 0)
      const { forms } = line()!
      return forms.find((f) => f.length <= room) ?? forms.at(-1)?.slice(0, Math.max(0, room)) ?? ''
    }
    return (
      <Show when={line()}>
        <box flexDirection="row" gap={3} paddingLeft={2} paddingRight={2} height={1}>
          <Show when={line()!.news}><text fg={theme().warning} flexShrink={0}>{line()!.news}</text></Show>
          <text fg={theme().textMuted} wrapMode="none">{text()}</text>
        </box>
      </Show>
    )
  }
  const Panel = () => {
    const [open, setOpen] = createSignal(api.kv.get(PANEL_OPEN, true))
    const [over, setOver] = createSignal('')
    const columns = () => panels()[here()] ?? []
    return (
      <Show when={columns().length}>
        <box>
          <box flexDirection="row" gap={1} onMouseDown={() => { api.kv.set(PANEL_OPEN, !open()); setOpen(!open()) }}>
            <text fg={theme().text}>{open() ? '▼' : '▶'}</text>
            <text fg={theme().text}><b>{NAME}</b></text>
          </box>
          <Show when={open()}>
            <For each={columns()}>{(c) => (
              <box onMouseOver={() => setOver(c.about ?? '')} onMouseOut={() => setOver('')}>
                <text fg={theme().text}>{c.title}</text>
                <For each={c.rows}>{([label, ...figures]) => (
                  <box flexDirection="row" justifyContent="space-between" paddingLeft={2}>
                    <text fg={theme().textMuted}>{label}</text>
                    <text fg={theme().textMuted}>{figures.filter(Boolean).join('  ')}</text>
                  </box>
                )}</For>
              </box>
            )}</For>
            <Show when={over()}><text fg={theme().textMuted} wrapMode="word">{over()}</text></Show>
          </Show>
        </box>
      </Show>
    )
  }
  api.slots.register({ order: 150, slots: { app_bottom: () => <Bottom />, sidebar_content: () => <Panel /> } }) // the panel right under the context
}

export default { id: NAME, tui }
