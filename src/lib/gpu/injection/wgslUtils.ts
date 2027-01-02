export function indent(wgsl: string, levels: number) {
  if (!globalThis.WEBGPU_DEBUG) return wgsl

  const indentSpaces = ' '.repeat(levels * 2)
  return wgsl
    .split('\n')
    .map((line) => indentSpaces + line)
    .join('\n')
}

export function wgslTrue(condition: number | boolean) {
  return condition ? 'true' : 'false'
}

export function wgslFalse(condition: number | boolean) {
  return condition ? 'false' : 'true'
}

export function wgslFloat(v: number): string {
  const literal = String(v)
  return Number.isInteger(v) && !literal.includes('e') ? `${literal}.0` : literal
}

/**
 * Tagged template for WGSL code generation.
 * Accepts strings and numbers as interpolated values.
 * A decimal point or exponent makes a numeric literal an abstract float in WGSL.
 */
export function wgsl(strings: TemplateStringsArray, ...values: (string | number)[]): string {
  return String.raw(strings, ...values.map((v) => typeof v === 'number' ? wgslFloat(v) : v))
}
