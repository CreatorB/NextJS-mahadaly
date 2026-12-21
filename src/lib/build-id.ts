import fs from 'node:fs'
import path from 'node:path'

let cacheBuildId = ''

export function getBuildId(): string {
  if (cacheBuildId) return cacheBuildId
  try {
    const isi = fs.readFileSync(path.join(process.cwd(), '.next', 'BUILD_ID'), 'utf8').trim()
    cacheBuildId = isi || 'dev'
  } catch {
    cacheBuildId = 'dev'
  }
  return cacheBuildId
}
