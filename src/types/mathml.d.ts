import type React from 'react'

type MathMLProps = React.DetailedHTMLProps<React.HTMLAttributes<MathMLElement>, MathMLElement>
type MathElementProps = MathMLProps & { display?: 'block' | 'inline' }
// Operator spacing. Unlike CSS padding, these replace the default space around the operator instead of adding to it.
type MathOperatorProps = MathMLProps & { lspace?: string, rspace?: string }

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      math: MathElementProps
      mfrac: MathMLProps
      mi: MathMLProps
      mn: MathMLProps
      mo: MathOperatorProps
      mrow: MathMLProps
      msub: MathMLProps
      mtext: MathMLProps
      munder: MathMLProps
    }
  }
}
