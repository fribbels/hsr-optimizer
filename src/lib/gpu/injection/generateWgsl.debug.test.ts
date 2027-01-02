// @vitest-environment jsdom
import { generateWgsl } from 'lib/gpu/injection/generateWgsl'
import {
  addE6S5Teammate,
} from 'lib/gpu/tests/webgpuTestGenerator'
import { generateTestRelics } from 'lib/gpu/tests/webgpuTestUtils'
import { packPrecomputedStats } from 'lib/gpu/webgpuDataTransform'
import { canUseUniformStats } from 'lib/gpu/webgpuDevice'
import type { GpuConstants } from 'lib/gpu/webgpuTypes'
import { generateContext } from 'lib/optimization/context/calculateContext'
import { SortOption } from 'lib/optimization/sortOptions'
import { initializeContextConditionals } from 'lib/simulations/contextConditionals'
import { generateFullDefaultForm } from 'lib/simulations/utils/benchmarkForm'
import { Metadata } from 'lib/state/metadataInitializer'
import { normalizeForm } from 'lib/stores/optimizerForm/optimizerFormConversions'
import { clone } from 'lib/utils/objectUtils'
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest'

Metadata.initialize()

const DEBUG_GPU_CONSTANTS = {
  USE_UNIFORM_STATS: false,
  WORKGROUP_SIZE: 256,
  BLOCK_SIZE: 16_384,
  CYCLES_PER_INVOCATION: 256,
  RESULTS_LIMIT: 1_024,
  COMPACT_LIMIT: 4_096,
  DEBUG: true,
  TUPLE_MODE: false,
} satisfies GpuConstants

describe('WebGPU debug shader output', () => {
  it('packs default and rotation stats at the same offsets after worker reconstruction', () => {
    const context = generateContext(normalizeForm(generateFullDefaultForm('1102', '23000', 0, 1)))
    const data = packPrecomputedStats(context)
    const stride = context.maxContainerArrayLength
    expect(data).toHaveLength(context.allActions.length * stride)
    const offset = context.defaultActions.length * stride
    const rotationStats = context.rotationActions[0].precomputedStats.a
    expect(data.slice(offset, offset + rotationStats.length)).toEqual(Float32Array.from(rotationStats))

    const restored = clone(context)
    initializeContextConditionals(restored)
    expect(packPrecomputedStats(restored)).toEqual(data)
  })

  it('uses storage when the packed stats exceed the uniform limit or the layout is unsupported', () => {
    const request = normalizeForm(generateFullDefaultForm('1102', '23000', 0, 1))
    const context = generateContext(request)
    const relics = generateTestRelics()
    const data = packPrecomputedStats(context)
    const features = new Set(['uniform_buffer_standard_layout'])
    vi.stubGlobal('navigator', { gpu: { wgslLanguageFeatures: features } })
    try {
      const generate = (limit: number) =>
        generateWgsl(context, request, relics, {
          ...DEBUG_GPU_CONSTANTS,
          USE_UNIFORM_STATS: canUseUniformStats(data, limit),
        })
      expect(generate(0)).toContain('var<storage, read> precomputedStats')
      const bytes = data.byteLength
      expect(generate(bytes)).toContain('var<uniform> precomputedStats')
      expect(generate(bytes - 1)).toContain('var<storage, read> precomputedStats')
      features.clear()
      expect(generate(bytes)).toContain('var<storage, read> precomputedStats')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('matches the CPU last-default-action container and preserves every other register', () => {
    const request = normalizeForm(generateFullDefaultForm('1005b1', '23001', 6, 5))
    request.resultSort = SortOption.COMBO.key
    addE6S5Teammate(request, 0, '8008', '21051')
    addE6S5Teammate(request, 1, '1225', '23035')
    addE6S5Teammate(request, 2, '1309', '23026')

    const context = generateContext(request)
    const wgsl = generateWgsl(context, request, generateTestRelics(), DEBUG_GPU_CONSTANTS)
    const lastDefaultIndex = context.defaultActions.length - 1

    expect(lastDefaultIndex).toBeGreaterThan(0)
    expect(wgsl).toContain(`var debugContainer: array<f32, ${context.maxContainerArrayLength}> = container${lastDefaultIndex};`)
    expect(wgsl).toContain('debugEhp0Value')

    const statsLength = Math.max(...context.allActions.map((action) => action.config.registersOffset))
    for (const [i, action] of context.allActions.entries()) {
      const registerCopy = `Copy action ${i} registers to debug container`
      if (i === lastDefaultIndex) {
        expect(wgsl).not.toContain(registerCopy)
        continue
      }

      expect(wgsl).toContain(registerCopy)
      const actionSlot = statsLength + action.registerIndex
      expect(wgsl).toContain(`debugContainer[${actionSlot}] = container${i}[${actionSlot}];`)
      for (const hit of action.hits ?? []) {
        const hitSlot = statsLength + context.allActions.length + hit.registerIndex
        expect(wgsl).toContain(`debugContainer[${hitSlot}] = container${i}[${hitSlot}];`)
      }
    }
  })

  it('matches CPU last-recorded semantics for combo buff output', () => {
    const request = normalizeForm(generateFullDefaultForm('1313', '23000', 6, 5))
    request.resultSort = SortOption.COMBO_BUFF.key

    const context = generateContext(request)
    const wgsl = generateWgsl(context, request, generateTestRelics(), DEBUG_GPU_CONSTANTS)

    expect(wgsl).toContain('let defaultComboBuff = comboBuff;')
    expect(wgsl).toContain('comboBuff = defaultComboBuff;')
    expect(wgsl).toContain('*p_comboBuff = comboBuff;')
    expect(wgsl).not.toContain('*p_comboBuff += comboBuff;')
  })
})
