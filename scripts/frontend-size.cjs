// Count tracked production code, including shared modules and staged additions.
// Usage: node scripts/frontend-size.cjs [base revision] [target revision] [--json]
const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const ts = require('typescript')
const postcss = require('postcss')
const maxBuffer = 16 * 1024 * 1024
const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer})

function source(ref) {
  const list = ref ? git('ls-tree', '-r', '-z', '--name-only', ref, '--', 'src') : git('ls-files', '-z', 'src')
  const files = list.split('\0').filter(file => /\.(tsx?|css)$/.test(file))
  if (!ref) return files.map(file => [file, fs.readFileSync(file, 'utf8')])

  // Read the blobs directly. Git diff statistics can omit text containing a NUL byte.
  const data = execFileSync('git', ['cat-file', '--batch'], {
    input: files.map(file => `${ref}:${file}\n`).join(''), maxBuffer,
  })
  let offset = 0
  return files.map(file => {
    const start = data.indexOf(10, offset) + 1
    const header = data.toString('utf8', offset, start).trim()
    const size = Number(header.split(' ').pop())
    if (!start || !Number.isInteger(size)) throw Error('Cannot read ' + file)
    offset = start + size + 1
    return [file, data.toString('utf8', start, start + size)]
  })
}

function measure(ref) {
  const areas = new Map()
  for (const [file, code] of source(ref)) {
    const [, root, sub, child] = file.split('/')
    const area = root === 'pages' && child ? sub : sub ? root : 'app'
    const css = file.endsWith('.css')
    const lines = code ? code.split('\n').length - Number(code.endsWith('\n')) : 0
    const nonspace = code.replace(/\s/g, '').length
    let declarations = 0
    let nodes = 0
    if (css) {
      postcss.parse(code).walkDecls(() => { declarations++ })
    } else {
      const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest)
      function visit(node) {
        nodes++
        ts.forEachChild(node, visit)
      }
      visit(tree)
    }
    for (const name of [area, 'total']) {
      const counts = areas.get(name) ?? {lines: 0, ts: 0, css: 0, declarations: 0, nodes: 0, nonspace: 0}
      counts.lines += lines
      counts[css ? 'css' : 'ts'] += lines
      counts.declarations += declarations
      counts.nodes += nodes
      counts.nonspace += nonspace
      areas.set(name, counts)
    }
  }
  return areas
}

const args = process.argv.slice(2)
const [baseRef = '0ff33b2', targetRef] = args.filter(arg => arg !== '--json')
const base = measure(baseRef)
const current = measure(targetRef)
const areas = []
for (const area of new Set([...base.keys(), ...current.keys()])) {
  if (area === 'total') continue
  const before = base.get(area)?.lines ?? 0
  const after = current.get(area)?.lines ?? 0
  areas.push({area, before, after, saved: before - after})
}

const before = base.get('total')
const after = current.get('total')
if (!before || !after) throw Error('Both revisions must contain production source in src/')
const metrics = Object.keys(before).map(metric => {
  const saved = before[metric] - after[metric]
  const reduction = before[metric] ? Number((100 * saved / before[metric]).toFixed(2)) : null
  return {metric, before: before[metric], after: after[metric], saved, reduction}
})
// A reduction of exactly 30% still falls short of a strictly greater target.
const maxLines = Math.floor((before.lines * 7 - 1) / 10)
const remaining = Math.max(0, after.lines - maxLines)
if (args.includes('--json')) {
  console.log(JSON.stringify({baseRef, targetRef: targetRef ?? 'working tree', areas, metrics, maxLines, remaining}))
} else {
  console.table(areas)
  console.table(metrics.map(row => ({...row, reduction: row.reduction == null ? 'n/a' : row.reduction + '%'})))
  console.log('Lines to exceed 30%', remaining)
}
