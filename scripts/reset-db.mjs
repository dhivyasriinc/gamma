import fs from 'node:fs'
import path from 'node:path'

const dataDir = path.join(process.cwd(), process.env.DATA_DIR || '.data')
if (!fs.existsSync(dataDir)) {
  console.log('Nothing to reset — the data folder does not exist yet.')
  process.exit(0)
}
for (const name of ['gamma.db', 'gamma.db-wal', 'gamma.db-shm']) {
  const file = path.join(dataDir, name)
  if (fs.existsSync(file)) {
    fs.unlinkSync(file)
    console.log(`Removed ${path.relative(process.cwd(), file)}`)
  }
}
console.log('Database reset. Encrypted uploads were left untouched in .data/uploads.')
