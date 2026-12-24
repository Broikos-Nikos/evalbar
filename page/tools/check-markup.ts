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

/* And the meta description, which is the same sentence's figures in another
   wording and is read by exactly the readers the empty h1 was failing. */
const desc = /<meta[^>]+name="description"[^>]+content="([^"]*)"/.exec(html)
if (desc === null) fails.push('index.html has no meta description')

if (fails.length) {
  console.error(fails.map((f) => 'FAIL  ' + f).join('\n'))
  process.exit(1)
}
console.log(`check:markup ok: the h1 in index.html is the ${want.length} character sentence the measurements say`)
