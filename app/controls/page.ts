/** Elements of the page that take keys, clicks and touches themselves. The last one can scroll. */
const TAKERS = 'a, button, input, select, textarea, .box'

/** The event belongs to one of them, not to the game. */
export const isOnPage = ({ target }: Event): boolean =>
  target instanceof Element && target.closest(TAKERS) !== null

/**
 * The page fills the screen, and a phone lies on its side where the browser can turn it: the
 * original's picture is wide. Browsers only allow this in the moment of a click or touch.
 */
export async function fillScreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    const { orientation } = screen as { orientation?: { lock?(to: string): Promise<void> } }
    await orientation?.lock?.('landscape')
  } catch {
    // It stays as it is
  }
}
