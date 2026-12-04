// @vitest-environment jsdom
import type * as pngEncoder from 'lib/utils/pngEncoder'
import type {
  PngEncodeRequest,
  PngEncodeResponse,
} from 'lib/utils/pngEncodeWorker'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const { worker } = vi.hoisted(() => {
  class TestWorker {
    onmessage?: (event: MessageEvent<PngEncodeResponse>) => void
    onerror?: () => void
    postMessage = vi.fn<(request: PngEncodeRequest, transfer: Transferable[]) => void>()
    terminate = vi.fn()
  }
  return { worker: new TestWorker() }
})

vi.mock('lib/utils/pngEncodeWorker.ts?worker', () => ({
  default: vi.fn(function() {
    return worker
  }),
}))

let encodePng: typeof pngEncoder.encodePng

beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
  const encoder = await import('lib/utils/pngEncoder')
  encodePng = encoder.encodePng
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function respond(index: number, blob: Blob | null): void {
  const { id } = worker.postMessage.mock.calls[index][0]
  worker.onmessage?.(new MessageEvent('message', { data: { id, blob } }))
}

describe('encodePng', () => {
  it('uses canvas.toBlob when worker encoding is unavailable', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined)
    const canvas = document.createElement('canvas')
    const blob = new Blob(['png'], { type: 'image/png' })
    const toBlob = vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => callback(blob))

    await expect(encodePng(canvas)).resolves.toBe(blob)
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png')
    expect(worker.postMessage).not.toHaveBeenCalled()
  })

  it('matches concurrent worker responses to the correct canvas', async () => {
    const first = encodePng(document.createElement('canvas'))
    const second = encodePng(document.createElement('canvas'))
    const firstBlob = new Blob(['first'])
    const secondBlob = new Blob(['second'])
    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2))

    respond(1, secondBlob)
    respond(0, firstBlob)

    await expect(first).resolves.toBe(firstBlob)
    await expect(second).resolves.toBe(secondBlob)
  })

  it('rejects when both the worker and canvas fallback fail', async () => {
    const canvas = document.createElement('canvas')
    const error = new DOMException('Canvas is tainted', 'SecurityError')
    vi.spyOn(canvas, 'toBlob').mockImplementation(() => {
      throw error
    })
    const result = encodePng(canvas)
    const rejected = expect(result).rejects.toBe(error)
    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledOnce())

    respond(0, null)

    await rejected
  })

  it('finishes pending requests and disables the worker after a crash', async () => {
    const canvas = document.createElement('canvas')
    const blob = new Blob(['fallback'])
    const toBlob = vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => callback(blob))
    const pending = [encodePng(canvas), encodePng(canvas)]
    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2))

    worker.onerror?.()

    await expect(Promise.all(pending)).resolves.toEqual([blob, blob])
    await expect(encodePng(canvas)).resolves.toBe(blob)
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
    expect(toBlob).toHaveBeenCalledTimes(3)
  })

  it('falls back when the bitmap cannot be transferred to the worker', async () => {
    const canvas = document.createElement('canvas')
    const blob = new Blob(['fallback'])
    vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => callback(blob))
    worker.postMessage.mockImplementation(() => {
      throw new Error('Transfer failed')
    })

    await expect(encodePng(canvas)).resolves.toBe(blob)
  })

  it('falls back when bitmap creation fails', async () => {
    const canvas = document.createElement('canvas')
    const blob = new Blob(['fallback'])
    vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => callback(blob))
    vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('Bitmap creation failed'))

    await expect(encodePng(canvas)).resolves.toBe(blob)
    expect(worker.postMessage).not.toHaveBeenCalled()
  })

  it('closes a bitmap and falls back if the worker crashes while it is being created', async () => {
    const canvas = document.createElement('canvas')
    const blob = new Blob(['fallback'])
    vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => callback(blob))
    const first = encodePng(canvas)
    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledOnce())

    let finishBitmap: ((bitmap: { close: () => void }) => void) | undefined
    const bitmap = { close: vi.fn() }
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() =>
        new Promise<{ close: () => void }>((resolve) => {
          finishBitmap = resolve
        })
      ),
    )
    const second = encodePng(canvas)
    worker.onerror?.()
    finishBitmap?.(bitmap)

    await expect(Promise.all([first, second])).resolves.toEqual([blob, blob])
    expect(bitmap.close).toHaveBeenCalledOnce()
    expect(worker.postMessage).toHaveBeenCalledOnce()
  })
})
