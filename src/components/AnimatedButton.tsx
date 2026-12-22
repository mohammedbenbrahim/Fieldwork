import type { ComponentProps } from 'react'
import { Button } from '@animate-ui/react/primitives/buttons/button'

/** Animate UI press feedback with Fieldwork's existing button classes. */
export default function AnimatedButton(props: ComponentProps<typeof Button>) {
  return <Button tapScale={0.97} {...props} />
}
