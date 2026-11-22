const {buildSync} = require('esbuild')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-diagnostics-'))
const storage = new Map()
const callbacks = []
const events = new Map()
const originalInterval = global.setInterval
const originalConsole = {warn: console.warn, error: console.error}
global.localStorage = {getItem: key => key === 'token' ? 'test-token' : storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)}
global.sessionStorage = {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)}
global.location = {pathname: '/music'}
global.navigator = {userAgent: 'Test TV', onLine: true}
global.window = {addEventListener: (name, callback) => events.set(name, callback)}
global.setInterval = callback => { callbacks.push(callback); return 1 }
let requests = []
global.fetch = async (url, options) => {requests.push({url, ...options}); return {ok: true}}
const compile = (entry, name) => {
    const target = path.join(temporary, name + '.cjs')
    buildSync({entryPoints: [entry], outfile: target, bundle: true, platform: 'node', format: 'cjs'})
    return require(target)
}
async function main() {
    const logs = compile('src/diagnostics/clientLogs.ts', 'logs')
    logs.installClientDiagnostics()
    logs.reportClientError('audio.play', 'Failed token=secret-value Authorization: Bearer jwt-secret')
    logs.reportClientError('audio.play', 'Failed token=secret-value Authorization: Bearer jwt-secret')
    assert.equal(JSON.parse(storage.get('pending-client-diagnostics')).length, 1)
    await callbacks[0]()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(requests.length, 1)
    assert.ok(!requests[0].body.includes('secret-value'))
    assert.ok(!requests[0].body.includes('jwt-secret'))
    global.navigator.onLine = false
    for (let i = 0; i < 100; i++) logs.reportClientError('offline', `Failure ${i}`)
    await callbacks[0]()
    assert.equal(requests.length, 1)
    assert.equal(JSON.parse(storage.get('pending-client-diagnostics')).length, 50)
    global.navigator.onLine = true
    global.fetch = async () => { throw new Error('Offline') }
    await callbacks[0]()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(JSON.parse(storage.get('pending-client-diagnostics')).length, 50)

    const buffer = compile('src/pages/streaming-platform/hooks/hlsBuffering.ts', 'buffer')
    const media = {currentTime: 15, buffered: {length: 2, start: i => [0, 100][i], end: i => [30, 150][i]}}
    assert.equal(buffer.bufferedAhead(media), 15)
    media.currentTime = 50
    assert.equal(buffer.bufferedAhead(media), 0)
    media.currentTime = 110
    assert.equal(buffer.bufferedAhead(media), 40)
    assert.ok(buffer.hlsBufferConfig.maxBufferLength >= 60)
    assert.ok(buffer.hlsBufferConfig.backBufferLength <= 30)
    console.log('Passed diagnostic redaction, deduplication, offline queue limits, retry retention, and buffer gap checks.')
}
main().catch(error => {console.log(error); process.exitCode = 1}).finally(() => {
    global.setInterval = originalInterval
    console.warn = originalConsole.warn
    console.error = originalConsole.error
    fs.rmSync(temporary, {recursive: true, force: true})
})
