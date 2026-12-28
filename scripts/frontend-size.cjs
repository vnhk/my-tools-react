// Count tracked production code, including shared modules and staged additions.
// Usage: node scripts/frontend-size.cjs [base revision] [target revision]
const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const ts = require('typescript')
const postcss = require('postcss')
const git = (...args) => execFileSync('git', args, {encoding:'utf8', maxBuffer:16*1024*1024})
function source(ref) {
  const list = ref ? git('ls-tree','-r','--name-only',ref,'--','src') : git('ls-files','src')
  const files = list.split('\n').filter(f => /\.(tsx?|css)$/.test(f))
  if (!ref) return files.map(f => [f,fs.readFileSync(f,'utf8')])
  const data = execFileSync('git',['cat-file','--batch'],{
    input: files.map(f => ref+':'+f+'\n').join(''), maxBuffer:16*1024*1024
  })
  let offset=0
  return files.map(file => {
    const start=data.indexOf(10,offset)+1
    const size=Number(data.toString('utf8',offset,start).trim().split(' ').pop())
    if(!Number.isInteger(size)) throw Error('Cannot read '+file)
    offset=start+size+1
    return [file,data.toString('utf8',start,start+size)]
  })
}
function measure(ref) {
  const areas = new Map()
  for (const [file,code] of source(ref)) {
    const [,root,sub,child] = file.split('/')
    const area = root==='pages' && child ? sub : sub ? root : 'app'
    const css = file.endsWith('.css')
    const lines = code.split(/\r?\n/).length - Number(code.endsWith('\n'))
    let declarations=0, nodes=0
    if(css) postcss.parse(code).walkDecls(() => { declarations++ })
    else {
      const tree = ts.createSourceFile(file,code,ts.ScriptTarget.Latest)
      function visit(n) { nodes++; ts.forEachChild(n,visit) }
      visit(tree)
    }
    for (const name of [area,'total']) {
      const a=areas.get(name) ?? {lines:0, ts:0, css:0, declarations:0, nodes:0, nonspace:0}
      a.lines+=lines
      a[css?'css':'ts']+=lines
      a.declarations+=declarations
      a.nodes+=nodes
      a.nonspace+=code.replace(/\s/g,'').length
      areas.set(name,a)
    }
  }
  return areas
}
const base=measure(process.argv[2]||'0ff33b2')
const current=measure(process.argv[3])
const report=[]
for(const key of new Set([...base.keys(),...current.keys()])) {
  const before=base.get(key)?.lines||0, after=current.get(key)?.lines||0
  if(key!=='total') report.push({area:key,before,after,saved:before-after})
}
console.table(report)
console.table({before:base.get('total'),after:current.get('total')})
const before=base.get('total').lines, after=current.get('total').lines
console.log('Line reduction',((before-after)*100/before).toFixed(2)+'%', 'Lines to exceed 30%',Math.max(0,after-Math.ceil(before*0.7)+1))
