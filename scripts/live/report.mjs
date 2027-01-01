import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline'
import { fileURLToPath, URL } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

// Helps .github/workflows/data-sync.yml tell the owner why an update stopped. Names and errors
// come from outside, so they travel through files here and never through a shell line.
//   <command> | node report.mjs keep   shows the output and keeps a copy without secrets
//   node report.mjs write              turns that copy into the text of an issue
const logPath = env => join(env.RUNNER_TEMP, 'data-sync.log'), issuePath = env => join(env.RUNNER_TEMP, 'data-sync-issue.md')
const secretNames = ['R2', 'OCI'].flatMap(store => ['ENDPOINT', 'ACCESS_KEY_ID', 'SECRET_ACCESS_KEY', 'BUCKET'].map(key => `${store}_${key}`))
const steps = { pnpm: 'cài pnpm', node: 'cài Node', install: 'cài thư viện', sync: 'đọc và kiểm tra dữ liệu mới', lint: 'lint', types: 'typecheck', tests: 'test', build: 'build', publish: 'đưa dữ liệu lên main', develop: 'gộp main vào develop' }

/** Every secret of the two stores, and the host names inside them. */
export function secretsIn(env) {
  const values = secretNames.flatMap(name => {
    const value = env[name]?.trim()
    if (!value) return []
    if (!name.endsWith('ENDPOINT') || !URL.canParse(value)) return [value]
    const { host, hostname } = new URL(value)
    return [value, host, hostname, hostname.split('.')[0]]
  })
  // Longest first, so a short value never breaks up a longer one.
  return [...new Set(values)].filter(Boolean).sort((a, b) => b.length - a.length)
}
export const hide = (text, secrets) => secrets.reduce((shown, secret) => shown.replaceAll(secret, '***'), text)

/** The end of the log, or the list of failed tests when there is one. */
export function reason(log, lines = 40, length = 5000) {
  const text = stripVTControlCharacters(log).trimEnd(), failed = text.lastIndexOf('failing tests:')
  const shown = failed < 0 ? text.split('\n').slice(-lines).join('\n') : text.slice(failed)
  return failed < 0 ? shown.slice(-length) : shown.slice(0, length)
}

/** `results`: the `steps` object of the workflow. */
export function issueText({ results, log, runUrl, develop }) {
  const link = `[Mở lần chạy](${runUrl})`
  if (develop === 'conflict') return `Dữ liệu mới đã lên \`main\` và lên trang. \`main\` chưa gộp được vào \`develop\` vì hai nhánh sửa cùng một chỗ, nên \`develop\` được giữ nguyên.\n\nCần gộp tay \`main\` vào \`develop\`. Issue này tự đóng ở lần chạy sau khi \`develop\` đã có dữ liệu mới.\n\n${link}\n`
  const stopped = Object.keys(steps).find(id => results[id]?.outcome === 'failure'), published = results.publish?.outcome === 'success', why = reason(log)
  // A fence longer than any in the log, so the log cannot end it and mention people or add links.
  const fence = '`'.repeat(Math.max(3, ...[...why.matchAll(/`+/g)].map(([run]) => run.length + 1)))
  return `Cập nhật dừng ở bước **${steps[stopped] ?? 'chuẩn bị'}**. ${published ? 'Dữ liệu mới đã lên `main`, chỉ phần sau đó bị dừng.' : 'Trang vẫn chạy với dữ liệu cũ.'}\n\n${why ? `Lý do trong nhật ký:\n\n${fence}text\n${why}\n${fence}\n\n` : ''}${link}\n`
}

async function keep(env) {
  const secrets = secretsIn(env), pause = randomUUID()
  // The runner already hides the secrets themselves, but not the host names inside them.
  const known = new Set(secretNames.map(name => env[name]?.trim()))
  for (const secret of secrets) if (!known.has(secret)) process.stdout.write(`::add-mask::${secret}\n`)
  // Until the closing line, nothing in the output can act as a command for the runner.
  process.stdout.write(`::stop-commands::${pause}\n`)
  writeFileSync(logPath(env), '')
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    const shown = `${hide(line, secrets)}\n`
    process.stdout.write(shown); appendFileSync(logPath(env), shown)
  }
  process.stdout.write(`::${pause}::\n`)
}

function write(env) {
  let log = ''
  try { log = readFileSync(logPath(env), 'utf8') } catch { /* It stopped before the first logged step. */ }
  writeFileSync(issuePath(env), issueText({ results: JSON.parse(env.STEPS), log, runUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`, develop: env.DEVELOP }))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'keep') await keep(process.env)
  else if (process.argv[2] === 'write') write(process.env)
  else throw new Error('Use keep or write')
}
