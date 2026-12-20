import { strict as assert } from 'node:assert'
import { demoData, moveTask, parseBackup } from '../src/utils/data'
import { safeNoteUrl } from '../src/utils/markdown'
import { patchTasks } from '../src/utils/schedule'

const db = demoData()
db.workspaces[0].tags = ['Planning']
db.pages[0].favorite = true
assert.deepEqual(parseBackup(JSON.stringify(db)), db)
for (const key of ['constructor', '__proto__', 'prototype']) {
  assert.throws(() => parseBackup(JSON.stringify({ ...db, [key]: {} })))
}
assert.throws(() => parseBackup(JSON.stringify({ ...db, pages: [{ ...db.pages[0], parentId: db.pages[0].id }] })))
assert.throws(() => parseBackup(JSON.stringify({ ...db, workspaces: [{ ...db.workspaces[0], tags: [null] }] })))
assert.throws(() => parseBackup(JSON.stringify({ ...db, tasks: [{ ...db.tasks[0], status: 'invalid' }] })))
assert.equal(safeNoteUrl('https://example.org/help', 'href'), 'https://example.org/help')
for (const url of ['javascript:alert(1)', 'data:text/html,test', '//example.org', 'https://user:pass@example.org']) {
  assert.equal(safeNoteUrl(url, 'href'), undefined)
}
assert.equal(safeNoteUrl('https://example.org/pixel', 'src'), undefined)
const [a, b, c] = db.tasks
assert.deepEqual(moveTask([a, b, c], a.id, b.id, true), [b, a, c])
const done = moveTask(patchTasks([a, b], a.id, { status: 'Done' }), a.id)
assert.equal(done[1].status, 'Done')
assert.equal(patchTasks(done, a.id, { status: 'In Progress' })[1].status, 'In Progress')
console.log('Backup, URL, ordering and status checks passed')
