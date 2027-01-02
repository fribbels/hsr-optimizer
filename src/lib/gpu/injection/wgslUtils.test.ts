import {
  wgsl,
  wgslFloat,
} from 'lib/gpu/injection/wgslUtils'
import {
  expect,
  test,
} from 'vitest'

test('WGSL float literals keep decimal and exponential notation', () => {
  expect(wgslFloat(1e22)).toBe('1e+22')
  expect(wgsl`${'scale'} * ${2} + ${1.5} - ${1e22}`).toBe('scale * 2.0 + 1.5 - 1e+22')
})
