// The whole film in one command: build the product with its film hooks and shoot every take, edit and encode, check.
//
//   node film/make.mjs              everything (about 45 minutes on an M2 Pro)
//   node film/make.mjs --no-build   reuse the last film build
// The render resumes from finished segments only when the edit and the takes are unchanged (render.mjs).
import { spawnSync } from 'node:child_process'
import { root } from './lib.mjs'

const pass = process.argv.slice(2)
for (const [script, ...args] of [['shoot.mjs', ...pass], ['check.mjs', '--captures'], ['render.mjs'], ['check.mjs']]) {
  console.log(`\n── node film/${script} ${args.join(' ')}`)
  const r = spawnSync(process.execPath, [root + 'film/' + script, ...args], { stdio: 'inherit', cwd: root })
  if (r.status) {
    console.error(`film/${script} failed (exit ${r.status})`)
    process.exit(r.status)
  }
}
