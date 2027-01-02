/**
 * The parts of Cloudflare's runtime that the server uses, and nothing more: `place.ts` stands in for all of it.
 * https://developers.cloudflare.com/durable-objects/api/
 */
declare module 'cloudflare:workers' {
  /** One end of a line to a page. */
  interface Line {
    readonly readyState: number
    /** Of a line that ends in the Worker, and not in an object. */
    accept(): void
    send(data: string | Uint8Array): void
    close(code?: number, reason?: string): void
    serializeAttachment(note: unknown): void
    deserializeAttachment(): unknown
  }
  interface State {
    readonly storage: {
      readonly kv: {
        get<T>(key: string): T | undefined
        put(key: string, value: unknown): void
        list<T>(options: { prefix: string }): Iterable<[string, T]>
      }
      put(key: string, value: unknown, options: { allowUnconfirmed: boolean }): PromiseLike<void>
      sync(): { then(done: () => void): unknown }
      setAlarm(time: number): PromiseLike<void>
      deleteAll(): PromiseLike<void>
    }
    acceptWebSocket(line: Line): void
    getWebSockets(): Line[]
    setWebSocketAutoResponse(pair: object): void
    /** The object stays until this is done. */
    waitUntil(work: Promise<unknown>): void
    /** When a line was last answered so. */
    getWebSocketAutoResponseTimestamp(line: Line): Date | null
  }
  /** D1, the database. */
  interface Database {
    prepare(query: string): Statement
    /** All of them, or none. */
    batch<Row>(statements: Statement[]): Promise<{ results: Row[] }[]>
  }
  interface Statement {
    bind(...values: (string | number | null | ArrayBuffer)[]): Statement
  }
  interface RateLimit {
    limit(options: { key: string }): Promise<{ success: boolean }>
  }
  interface Namespace {
    getByName(
      name: string,
      options: { locationHint?: string }
    ): { fetch(request: Request): Promise<Response> }
  }
  class DurableObject<Env> {
    protected readonly ctx: State
    protected readonly env: Env
    constructor(ctx: State, env: Env)
  }
}

declare class WebSocketPair {
  0: import('cloudflare:workers').Line
  1: import('cloudflare:workers').Line
}
declare const WebSocketRequestResponsePair: new (request: string, response: string) => object
