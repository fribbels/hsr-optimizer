import { COMPUTE_ENGINE_CPU } from 'lib/constants/constants'
import { SavedSessionKeys } from 'lib/constants/constantsSession'
import { webgpuNotSupportedNotification } from 'lib/interactions/notifications'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import type { OptimizerContext } from 'types/optimizer'

// Firefox and some GPUs require storage address space — uniform array<f32> violates the 16-byte stride
// requirement unless the 'uniform_buffer_standard_layout' feature is supported.
export function canUseUniformStats(context: OptimizerContext, maxBindingSize: number): boolean {
  if (!navigator.gpu?.wgslLanguageFeatures?.has('uniform_buffer_standard_layout')) return false
  // Extra hits grow every action's stats buffer, which can exceed the device's uniform binding limit.
  const bytes = context.allActions.length * context.maxContainerArrayLength * Float32Array.BYTES_PER_ELEMENT
  return bytes <= maxBindingSize
}

// Reuse one device, Firefox leaks memory for each new device
let cachedDevice: GPUDevice | undefined

export async function getWebgpuDevice(notify?: boolean) {
  if (cachedDevice) return cachedDevice
  try {
    const adapter: GPUAdapter | null = await navigator?.gpu?.requestAdapter()

    if (!adapter) {
      throw new Error('WebGPU adapter not available')
    }

    const device = await adapter.requestDevice({
      requiredLimits: {},
    })
    // Request a new device after a loss
    void device.lost.then(() => {
      if (cachedDevice === device) cachedDevice = undefined
    })
    cachedDevice = device
    return device
  } catch (e) {
    if (notify) {
      console.error('Webgpu not supported', e)
      webgpuNotSupportedNotification()
    }
  }
}

export async function verifyWebgpuSupport(warn: boolean) {
  try {
    const device = await getWebgpuDevice(warn)
    if (!device) {
      // GPU unavailable at startup — no chance of recovery, so persist CPU so it survives reloads
      useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.computeEngine, COMPUTE_ENGINE_CPU)
      SaveState.delayedSave()
    }
    return device
  } catch (e) {
    console.log(e)
    return null
  }
}
