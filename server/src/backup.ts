import { backUp } from './backupDb'
import { readConfig } from './config'

console.log(`Backed up to ${backUp(readConfig(process.env).dataDir)}`)
