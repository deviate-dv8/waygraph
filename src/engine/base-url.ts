// A base URL is one address, or several: the environments (clones of the app) a run may use. A list's order matters: its first is the
// default for every command that uses one environment, and the one flows go to first when several are free.

/** The addresses a `baseUrl` setting names, in order; a comma list (`WAYGRAPH_BASE_URL=http://a,http://b`) is a list too. */
export function urlsOf(value: string | readonly string[] | undefined): string[] {
  if (value === undefined) return [];
  const list = typeof value === "string" ? value.split(",") : value;
  return list.map((url) => url.trim()).filter(Boolean);
}

/** The first address: where a command that uses one environment goes. */
export function firstUrl(value: string | readonly string[] | undefined): string | undefined {
  return urlsOf(value)[0];
}

/** An address as a short name for a run log, a summary or a screen: its host (`env-b:3000`). */
export function hostOf(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}
