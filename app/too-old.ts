/** The first import of main.tsx. It tells app/start/start.ts that the program has come, or stops it. */
dispatchEvent(new Event('program'))
if ('tooOld' in globalThis) throw new Error('This browser is too old')
