export interface PngEncodeRequest {
  id: number
  bitmap: ImageBitmap
}

export interface PngEncodeResponse {
  id: number
  /** Null asks the caller to retry on the main thread. */
  blob: Blob | null
}

self.onmessage = async (event: MessageEvent<PngEncodeRequest>) => {
  const { id, bitmap } = event.data
  let blob: Blob | null = null
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.drawImage(bitmap, 0, 0)
      blob = await canvas.convertToBlob({ type: 'image/png' })
    }
  } catch {
    blob = null
  } finally {
    bitmap.close()
  }
  const response: PngEncodeResponse = { id, blob }
  self.postMessage(response)
}
