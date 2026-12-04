import type {
  PngEncodeRequest,
  PngEncodeResponse,
} from 'lib/utils/pngEncodeWorker'
import PngEncodeWorker from 'lib/utils/pngEncodeWorker.ts?worker'

const PNG_MIME_TYPE = 'image/png'

let worker: Worker | null = null
let workerUnavailable = false
let nextRequestId = 0
const pendingEncodes = new Map<number, (blob: Blob | null) => void>()

function encodeOnMainThread(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, PNG_MIME_TYPE))
}

/** Disables the failed worker and lets pending callers fall back to the main thread. */
function abandonWorker(): void {
  workerUnavailable = true
  worker?.terminate()
  worker = null
  for (const resolve of pendingEncodes.values()) resolve(null)
  pendingEncodes.clear()
}

function handleWorkerMessage(event: MessageEvent<PngEncodeResponse>): void {
  const { id, blob } = event.data
  const resolve = pendingEncodes.get(id)
  if (!resolve) return
  pendingEncodes.delete(id)
  resolve(blob)
}

function getWorker(): Worker | null {
  if (workerUnavailable) return null
  if (worker) return worker
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') {
    workerUnavailable = true
    return null
  }
  try {
    worker = new PngEncodeWorker()
  } catch {
    workerUnavailable = true
    return null
  }
  worker.onmessage = handleWorkerMessage
  worker.onerror = abandonWorker
  return worker
}

async function tryEncodeInWorker(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const encoder = getWorker()
  if (!encoder) return null

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(canvas)
  } catch {
    return null
  }
  // The worker may have failed while the bitmap was being made
  if (worker !== encoder) {
    bitmap.close()
    return null
  }

  const id = nextRequestId++
  return new Promise((resolve) => {
    pendingEncodes.set(id, resolve)
    const request: PngEncodeRequest = { id, bitmap }
    try {
      encoder.postMessage(request, [bitmap])
    } catch {
      pendingEncodes.delete(id)
      bitmap.close()
      resolve(null)
    }
  })
}

/**
 * Encodes PNGs in a worker so capture can continue without competing for main-thread time.
 * Falls back to canvas.toBlob when needed. Keep the canvas unchanged until this resolves.
 */
export async function encodePng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return (await tryEncodeInWorker(canvas)) ?? encodeOnMainThread(canvas)
}
