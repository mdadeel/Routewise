/** Replace `{name}` placeholders with values; unknown placeholders are left as-is. */
export function interpolate(
  message: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return message
  return message.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : `{${key}}`,
  )
}
