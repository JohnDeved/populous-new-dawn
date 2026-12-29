/** The first import of main.tsx: nothing else begins if index.html has found the browser too old. */
// index.html waits for this, or it loads the page again
dispatchEvent(new Event('program'))
if ('tooOld' in globalThis) throw new Error('This browser is too old')
