// The messages between the server plugin (server.ts) and the terminal plugin (tui.tsx). Each is one line of JSON inside OpenCode's
// own event `tui.command.execute`, the only event a plugin may publish that takes any text; OpenCode finds no command of that name
// and does nothing with it. No imports: both sides load this file.
//
// Is a terminal there? Never assumed: a question or a `run` counts only once the other side sent `ack` with its id, within ACK_MS.
// Only a TUI that shows the session (or a subagent of it) sends one. The desktop app, `opencode run`, an older OpenCode, a TUI
// without tui.tsx or of another VERSION, a window on another session: no ack, `ask` answers undefined, and the caller asks in text.
// A notice needs no message here: client.tui.showToast works in every TUI, with or without tui.tsx.
//
// Who reads along: every plugin, and every program that reaches OpenCode's HTTP port (only `serve`, `attach` and `--port` open one).
// So what a user types (`ask` without options: the email address, the sign-in code, a path) is encrypted to a key made for that one
// question. That stops readers. It does not stop a program that sends messages of its own: it can answer a question it saw, as it can
// answer OpenCode's own question tool. The recovery key, or a part of it, is not to be asked for here.

export const VERSION = 1
const PREFIX = `agent-services:${VERSION}:`
export const ACK_MS = 2000
export const ANSWER_MS = 10 * 60_000 // then the dialog closes, unanswered

export type Word = { word: string; about: string; group: string } // a row of the /agent-services menu
export type Line = { news?: string; forms: string[] } // the line at the bottom: what waits for the user, then the text, longest form first
export type Column = { title: string; rows: string[][]; about?: string } // as in panel.ts; about: shown while the pointer rests on it
export type Sealed = { key: string; iv: string; data: string }

/** `session` is the root session, '' for the home screen. `id` names a request; what answers it carries the same. */
type Head = { id: string; session: string }
export type ToTui = Head & (
  | { type: 'menu'; words: Word[] } // answers a `run` without words; with the id '' the user typed the command alone
  | { type: 'result'; text: string } // answers any other `run`; shown to the user, never to the model
  | { type: 'question'; header: string; text: string; options: string[]; key?: string } // no options: the user types, encrypted to `key`
  | { type: 'close' } // the question was answered elsewhere, or too late
  | { type: 'line'; line: Line | null }
  | { type: 'panel'; columns: Column[] })
export type ToServer = Head & (
  | { type: 'hello' } // a TUI shows this session now: send it the line and the panel
  | { type: 'run'; words: string } // the user chose these words of /agent-services; '' asks for the menu
  | { type: 'answer'; choice: string | null } // null: closed without one
  | { type: 'answer'; sealed: Sealed })
export type Message = ToTui | ToServer | (Head & { type: 'ack' })
export type BusEvent = { type: 'tui.command.execute'; properties: { command: string } }

export const pack = (m: Message): BusEvent => ({ type: 'tui.command.execute', properties: { command: PREFIX + JSON.stringify(m) } })

/** The message in an event of OpenCode's bus; null for any other event. */
export function unpack(e: { type: string; properties?: any }): Message | null {
  const command = e.type === 'tui.command.execute' ? e.properties.command : null
  if (typeof command !== 'string' || !command.startsWith(PREFIX)) return null
  try {
    return JSON.parse(command.slice(PREFIX.length))
  } catch {
    return null // not one of ours
  }
}

// ------------------------------------------------------------------ what the user types

const EC = { name: 'ECDH', namedCurve: 'P-256' }
const b64 = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)))
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const pair = () => crypto.subtle.generateKey(EC, false, ['deriveKey']) as Promise<CryptoKeyPair>
const publicOf = async (p: CryptoKeyPair) => b64(await crypto.subtle.exportKey('raw', p.publicKey))
const shared = async (mine: CryptoKeyPair, theirs: string) => crypto.subtle.deriveKey(
  { name: 'ECDH', public: await crypto.subtle.importKey('raw', bytes(theirs), EC, false, []) }, mine.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

export async function seal(text: string, key: string): Promise<Sealed> {
  const mine = await pair()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return { key: await publicOf(mine), iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await shared(mine, key), new TextEncoder().encode(text))) }
}

const unseal = async (s: Sealed, mine: CryptoKeyPair): Promise<string> =>
  new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(s.iv) }, await shared(mine, s.key), bytes(s.data)))

// ------------------------------------------------------------------ the server's side

type Open = { options: string[]; mine?: CryptoKeyPair; heard(): void; done(answer: string | null | undefined): void }

/** One per folder, as OpenCode's `event` hook is. `publish`: (e) => client.tui.publish({ body: e }). */
export function serverBus(publish: (e: BusEvent) => Promise<unknown>, on: {
  run(words: string, session: string): Promise<string | Word[]> // the user's own words, as if typed after /agent-services; '' answers the menu
  hello(session: string): void
}) {
  const open = new Map<string, Open>()
  const send = (m: Message): void => void publish(pack(m)).catch(() => undefined) // an older OpenCode has no such call: no ack follows
  return {
    /** Asks in the TUI that shows the session. The option chosen, or without options the text typed; null: closed without an
     * answer; undefined: no TUI shows the session, so nobody was asked. */
    async ask(session: string, header: string, text: string, options: string[]): Promise<string | null | undefined> {
      const id = crypto.randomUUID()
      const mine = options.length ? undefined : await pair()
      const key = mine && await publicOf(mine)
      return new Promise((resolve) => {
        const done: Open['done'] = (answer) => {
          clearTimeout(timer)
          if (open.delete(id) && answer !== undefined) send({ type: 'close', id, session })
          resolve(answer)
        }
        let timer = setTimeout(done, ACK_MS, undefined)
        open.set(id, { options, mine, done, heard: () => { clearTimeout(timer); timer = setTimeout(done, ANSWER_MS, null) } })
        send({ type: 'question', id, session, header, text, options, key })
      })
    },
    line: (session: string, line: Line | null): void => send({ type: 'line', id: '', session, line }),
    menu: (session: string, words: Word[]): void => send({ type: 'menu', id: '', session, words }),
    panel: (session: string, columns: Column[]): void => send({ type: 'panel', id: '', session, columns }),
    /** Every event of the `event` hook. */
    async event(e: { type: string; properties?: any }): Promise<void> {
      const m = unpack(e)
      if (!m) return
      const { id, session } = m
      const q = open.get(id)
      if (m.type === 'ack') q?.heard()
      else if (m.type === 'hello') on.hello(session)
      else if (m.type === 'run') {
        send({ type: 'ack', id, session })
        const said = await on.run(m.words, session).catch((error) => `That did not work: ${error.message}`)
        send(typeof said === 'string' ? { type: 'result', id, session, text: said } : { type: 'menu', id, session, words: said })
      } else if (m.type === 'answer' && q) {
        if ('sealed' in m) {
          const text = q.mine && await unseal(m.sealed, q.mine).catch(() => null) // not from our TUI: the question stays open
          if (text) q.done(text)
        } else if (m.choice === null || q.options.includes(m.choice)) q.done(m.choice)
      }
    },
    /** The folder's instance closes: what is still asked counts as closed. */
    end(): void {
      for (const q of [...open.values()]) q.done(null)
    },
  }
}
