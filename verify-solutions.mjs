import {judge} from './runner.js'
import problems from './problems.js'
import practical from './practical.js'
import fileLab from './file-lab.js'
import cTrack from './c-track.js'
import mipsTrack from './mips-track.js'

const firstId = Number(process.argv[2] ?? 1)
for (const problem of [...problems, ...practical, ...cTrack, ...mipsTrack, ...fileLab]) {
  if (problem.id < firstId) continue
  for (const [lang, code] of Object.entries(problem.solution)) {
    const result = await judge(problem, {code, mode:'submit', lang})
    console.log(problem.id, lang, result.status, result.passed+'/'+result.total)
    if (result.status !== 'Accepted') {
      console.error(result.cases.find(c => !c.ok))
      process.exitCode = 1
    }
  }
}
