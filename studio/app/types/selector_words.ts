/**
 * A selector in words, for the ones only Playwright reads (`sel.role(...)` and its siblings write `internal:role=button[name="Login"i]`):
 * `button "Login"`. A plain CSS selector has nothing to add, so it gives null.
 */
export function selectorWords(selector: string): string | null {
  if (!/^internal:|>>/.test(selector)) return null
  return selector
    .split(' >> ')
    .map((part) => wordsOf(part.trim()))
    .join(' in ')
}

const quoted = (raw: string) => {
  const match = /^"((?:[^"\\]|\\.)*)"[is]?$/.exec(raw)
  return match ? `"${(match[1] ?? '').replace(/\\(.)/g, '$1')}"` : raw
}

function wordsOf(part: string): string {
  const role = /^internal:role=([\w-]+)((?:\[[^\]]*\])*)$/.exec(part)
  if (role) {
    const props = [...(role[2] ?? '').matchAll(/\[([\w-]+)=(.*?)\](?=\[|$)/g)].map((m) =>
      m[1] === 'name' ? quoted(m[2] ?? '') : `${m[1]} ${m[2]}`
    )
    return [role[1], ...props].join(' ')
  }
  const testid = /^internal:testid=\[([\w-]+)=(.*)\]$/.exec(part)
  if (testid)
    return `test id ${quoted(testid[2] ?? '')}${testid[1] === 'data-testid' ? '' : ` (${testid[1]})`}`
  const attr = /^internal:attr=\[([\w-]+)=(.*)\]$/.exec(part)
  if (attr) return `${{ alt: 'alt text' }[attr[1] ?? ''] ?? attr[1]} ${quoted(attr[2] ?? '')}`
  const byText = /^internal:(text|label)=(.*)$/.exec(part)
  if (byText) return `${byText[1]} ${quoted(byText[2] ?? '')}`
  return part
}
