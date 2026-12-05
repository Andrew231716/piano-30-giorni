import { readHealthFile } from './reader'
self.onmessage = async (event: MessageEvent<File>) => {
  try {
    self.postMessage({ days: await readHealthFile(event.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error && !error.message.includes('\n') ? error.message : 'File XML non valido o incompleto.' })
  }
}
