import { build } from 'esbuild'
import { strict as assert } from 'node:assert'
import { runInNewContext } from 'node:vm'

async function bundle(entry, plugins = []) {
  const result = await build({ entryPoints: [entry], write: false, platform: 'node', format: 'cjs', bundle: true, plugins })
  return result.outputFiles[0].text
}
const { createRequire } = await import('node:module')
runInNewContext(await bundle('tests/data.test.ts'), { require: createRequire(import.meta.url), console, crypto, URL })

const device = await bundle('src/lib/device.ts', [{
  name: 'fake-session',
  setup(builder) {
    builder.onResolve({ filter: /^\.\/supabase$/ }, () => ({ path: 'auth', namespace: 'fake' }))
    builder.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: 'export const supabase = { auth: { onAuthStateChange: listen } }' }))
  },
}])
function session(id) {
  const local = new Map([['fieldwork-owner','a'], ['fieldwork-v1','private'], ['fieldwork-navigation','pages'],
    ['fieldwork-sync-v1','pairing'], ['fieldwork-focus-timer','timer'], ['unrelated','keep']])
  let listener, mounted = false, cleared = false
  const module = { exports: {} }
  runInNewContext(device, {
    module, listen: fn => { listener = fn }, window: { addEventListener() {} },
    document: { getElementById: () => ({ replaceChildren: () => { cleared = true } }) },
    location: { pathname: '/', replace() {} },
    localStorage: { getItem: key => local.get(key), setItem: (key,v) => local.set(key,v), removeItem: key => local.delete(key) },
  })
  const api = module.exports
  api.startDevice(() => { mounted = true })
  assert.equal(mounted, false)
  listener('INITIAL_SESSION', id ? { user: { id } } : null)
  assert.equal(mounted, true)
  assert.equal(local.get(api.deviceKey('fieldwork-v1')), id === 'a' ? 'private' : undefined)
  if (id === 'a') {
    listener('SIGNED_OUT', null)
    assert.equal(cleared, true)
    assert.equal(api.canWrite(), false)
    assert.deepEqual([...local], [['unrelated','keep']])
  }
}
for (const id of ['a','b','']) session(id)
console.log('Account isolation, sign-out cleanup and delayed write guard passed')
