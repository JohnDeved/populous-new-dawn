/** The first import of main.tsx: nothing else begins if index.html has found the browser too old. */
if ('tooOld' in globalThis) throw new Error('This browser is too old')
