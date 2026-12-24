/**
 * The page as a file, before any browser has run anything.
 *
 *   npm run check:markup        (inside npm run build, which needs no browser)
 *
 * `check:page` holds the headline a visitor sees, read out of the DOM after
 * `main.ts` has written it. That is the right place to hold what a visitor sees
 * and the wrong place to notice that the file shipped an empty `h1`: for a
 * reader with javascript off, a crawler or a link preview, the DOM that gate
 * reads never exists at all.
 *
 * Found on 24 December. `page/index.html` shipped `<h1 id="headline"></h1>` and
 * every gate was green, here and in the workspace, which also never looked:
 * this page lives at `page/index.html` and the workspace gates enumerate
 * `projects/<name>/index.html`, so evalbar had been invisible to them since it was
 * published.
 *
 * The rule: the `h1` in the file says what `headline()` says from the committed
 * measurements, word for word. Not "is not empty", because a sentence typed in
 * by hand is the next defect along: the figures in it move when the
 * measurements move, and nothing but equality notices.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { headline } from '../lib.ts'
import { measured } from './measured.ts'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const html = readFileSync(here('../index.html'), 'utf8')
const want = headline(measured())

const fails: string[] = []
const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
const shipped = m === null ? null : m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

if (shipped === null) fails.push('index.html has no h1, so the page ships no headline at all')
else if (shipped === '') fails.push('index.html ships an empty h1, so a reader without javascript has no headline')
else if (shipped !== want) {
  fails.push(`the h1 in index.html says\n      "${shipped}"\n      and the measurements say\n      "${want}"`)
}

/*
 * The description and og:description, by the figures they state rather than by
 * a set of numbers the measurements happen to contain somewhere. R-H2, the
 * auditor on 2026-12-24: check:page holds these in a browser and check:markup
 * held only og:image:alt, so a figure changed in either passed this gate.
 */
{
  const c = measured().semantic.comparisons.find((x) => x.stream === 'test')!
  const int = (n: number) => n.toLocaleString('en-US')
  const says = [`${int(c.lost)} wrong answers against ${int(c.won)} in ${int(c.n)} requests`, `about ${int(c.casesNeeded!)} would`]
  for (const key of ['name="description"', 'property="og:description"']) {
    const tag = new RegExp(`<meta[^>]+${key}[^>]+content="([^"]*)"`).exec(html)
    if (tag === null) {
      fails.push(`index.html has no ${key.split('"')[1]}`)
      continue
    }
    for (const phrase of says) {
      if (!tag[1].includes(phrase)) fails.push(`${key.split('"')[1]} does not say "${phrase}"`)
    }
  }
}

const desc = /<meta[^>]+name="description"[^>]+content="([^"]*)"/.exec(html)
if (desc === null) fails.push('index.html has no meta description')

const figures = JSON.stringify(measured())
/*
 * And what a reader gets, not only what the markup contains. Three breaks the
 * auditor got past the h1 check on 2026-12-24: `hidden` on the h1, which leaves
 * every gate green and every reader without a headline; a second h1 carrying a
 * wrong figure, because only the first match is read; and a figure changed in
 * the head's prose, which nothing held.
 */
const everyH1 = [...html.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g)]
if (everyH1.length > 1) fails.push(`index.html has ${everyH1.length} h1 elements and only the first one is held`)
for (const [, attrs] of everyH1) {
  if (/\bhidden\b/.test(attrs) || /display\s*:\s*none/i.test(attrs) || /visibility\s*:\s*hidden/i.test(attrs)) {
    fails.push('the h1 is hidden, so the sentence is in the file and no reader gets it')
  }
}
const altPrefix = 'The first screen of the evalbar page, headed: '
const alt = /<meta[^>]+property="og:image:alt"[^>]+content="([^"]*)"/.exec(html)
if (alt === null) fails.push('index.html has no og:image:alt, so a paste into Slack describes the card to nobody')
else if (!alt[1].startsWith(altPrefix)) fails.push(`og:image:alt does not open with ${JSON.stringify(altPrefix)}`)
else {
  const tail = alt[1].slice(altPrefix.length)
  if (!want.startsWith(tail)) fails.push(`og:image:alt says it is headed ${JSON.stringify(tail)} and the headline is ${JSON.stringify(want)}`)
}
{
  const sayable = new Set()
  for (const figure of figures.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
    sayable.add(figure)
    sayable.add(figure.replace(/,/g, ''))
  }
  for (const key of ['name="description"', 'property="og:description"', 'property="og:title"', 'property="og:image:alt"']) {
    const tag = new RegExp(`<meta[^>]+${key}[^>]+content="([^"]*)"`).exec(html)
    if (tag === null) continue
    for (const figure of tag[1].match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
      if (sayable.has(figure) || sayable.has(figure.replace(/,/g, ''))) continue
      fails.push(`${key.split('"')[1]} says ${figure}, which is not a figure the committed results produce`)
    }
  }
}

if (fails.length) {
  console.error(fails.map((f) => 'FAIL  ' + f).join('\n'))
  process.exit(1)
}
console.log(`check:markup ok: the h1 in index.html is the ${want.length} character sentence the measurements say`)
