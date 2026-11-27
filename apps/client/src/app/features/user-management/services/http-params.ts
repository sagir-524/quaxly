/** Query params for HttpClient/httpResource, without empty values. */
export function queryParams(
  values: Record<string, string | number | undefined | null>,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') {
      params[key] = value;
    }
  }
  return params;
}
