/**
 * cn — classname combiner.
 * Filters out falsy values and joins the rest with spaces.
 *
 * Usage: cn('btn', isActive && 'btn-active', `btn-${variant}`)
 */
export function cn(
  ...classes: (string | false | null | undefined)[]
): string {
  return classes.filter(Boolean).join(" ");
}
