const GAP_ABOVE_KEYBOARD = 8;

/**
 * How far to move a page up for the keyboard. `spareBelow` is the height under the last thing that
 * must stay visible; `maxLift` keeps the form from leaving the top of the screen.
 */
export function keyboardLift(keyboardHeight: number, spareBelow: number, maxLift: number) {
  'worklet';
  if (keyboardHeight <= 0) return 0;
  return Math.min(Math.max(0, keyboardHeight - spareBelow + GAP_ABOVE_KEYBOARD), Math.max(0, maxLift));
}
