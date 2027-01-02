import { MouseEvent, PointerEvent, useRef } from 'react'

// Props for a game key. It acts when the finger lands, not when it lifts: that
// feels quicker, and phones drop a click when two thumbs overlap. A click with
// no press before it (keyboard, screen reader) still counts.
export const usePress = (onPress: () => void) => {
  const pressed = useRef(false)
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button > 0) return // right or middle mouse button
      pressed.current = true
      onPress()
    },
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      const handled = pressed.current && e.detail !== 0
      pressed.current = false
      if (!handled) onPress()
      e.currentTarget.blur()
    },
  }
}
