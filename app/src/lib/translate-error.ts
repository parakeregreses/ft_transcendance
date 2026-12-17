export function translateApiError(
  errors: Record<string, string>,
  code: string | undefined,
  fallback: string
): string {
  return (code && errors[code]) || fallback;
}