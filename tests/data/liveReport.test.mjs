import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { fileURLToPath, URL } from 'node:url'
import { hide, issueText, reason, secretsIn } from '../../scripts/live/report.mjs'

const env = { R2_ENDPOINT: 'https://account0123.r2.fixture.test', R2_ACCESS_KEY_ID: 'made-up-id', R2_SECRET_ACCESS_KEY: 'made-up-id-and-more', R2_BUCKET: 'made-up-bucket', OCI_ENDPOINT: '', OCI_REGION: 'ap-fixture-1' }
const runUrl = 'https://github.com/fixture/repo/actions/runs/1'

test('no part of a secret is left in the text', () => {
  const text = hide('getaddrinfo ENOTFOUND account0123.r2.fixture.test; made-up-id-and-more; made-up-id; PUT https://account0123.r2.fixture.test/made-up-bucket/items', secretsIn(env))
  assert.equal(text, 'getaddrinfo ENOTFOUND ***; ***; ***; PUT ***/***/items')
  assert.deepEqual(secretsIn({}), [])
})

test('the issue says where it stopped and why, and the log cannot break out of its frame', () => {
  const results = { pnpm: { outcome: 'success' }, sync: { outcome: 'failure' }, lint: { outcome: 'skipped' } }
  const text = issueText({ results, runUrl, log: 'start\nDừng cập nhật 1.2.3:\n- 6 items disappeared\n```\n@someone [link](https://example.org)' })
  assert.match(text, /^Cập nhật dừng ở bước \*\*đọc và kiểm tra dữ liệu mới\*\*\. Trang vẫn chạy với dữ liệu cũ\./)
  assert.match(text, /\n````text\nstart\n[\s\S]*@someone \[link\]\(https:\/\/example\.org\)\n````\n/)
  assert.ok(text.endsWith(`[Mở lần chạy](${runUrl})\n`))
  const late = issueText({ results: { publish: { outcome: 'success' }, develop: { outcome: 'failure' } }, runUrl, log: 'rejected' })
  assert.match(late, /gộp main vào develop\*\*\. Dữ liệu mới đã lên `main`/); assert.doesNotMatch(late, /dữ liệu cũ/)
  assert.match(issueText({ results: {}, runUrl, log: '' }), /^Cập nhật dừng ở bước \*\*chuẩn bị\*\*[^`]*$/)
  assert.match(issueText({ results, runUrl, log: '', develop: 'conflict' }), /`develop` được giữ nguyên/)
})

test('the reason is the list of failed tests, or the end of the log', () => {
  assert.equal(reason(`${'ok\n'.repeat(500)}\u001b[31mfailing tests:\u001b[39m\n\nlive data`), 'failing tests:\n\nlive data')
  const long = reason(Array.from({ length: 100 }, (_, index) => `line ${index}`).join('\n'))
  assert.ok(long.startsWith('line 60') && long.endsWith('line 99'))
  assert.ok(reason('x'.repeat(9000)).length <= 5000)
})

test('the output is shown and kept without secrets, and cannot give the runner orders', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'sky-report-'))
  t.after(() => rm(folder, { recursive: true }))
  const child = spawn(process.execPath, [fileURLToPath(new URL('../../scripts/live/report.mjs', import.meta.url)), 'keep'], { env: { ...process.env, ...env, RUNNER_TEMP: folder }, stdio: ['pipe', 'pipe', 'inherit'] })
  let shown = ''
  child.stdout.on('data', bytes => { shown += bytes })
  child.stdin.end('Món mới: 1\n::error::made-up-id\nno line break at the end')
  assert.equal(await new Promise(resolve => child.on('close', resolve)), 0)
  assert.equal(await readFile(join(folder, 'data-sync.log'), 'utf8'), 'Món mới: 1\n::error::***\nno line break at the end\n')
  const lines = shown.trimEnd().split('\n'), paused = lines.findIndex(line => line.startsWith('::stop-commands::')), word = lines[paused].slice('::stop-commands::'.length)
  assert.ok(paused < lines.indexOf('::error::***') && lines.at(-1) === `::${word}::`)
  assert.ok(lines.slice(0, paused).every(line => line.startsWith('::add-mask::account0123')), 'only host names are masked here, the runner knows the secrets')
})
