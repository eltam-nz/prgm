import { restore } from './backupDb'
import { readConfig } from './config'

const file = process.argv[2]
if (!file) throw new Error('Say which backup to restore')
const replaced = await restore(readConfig(process.env).dataDir, file)
console.log(`Restored ${file}${replaced ? `. What it replaced is in ${replaced}` : ''}`)
