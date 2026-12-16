import { cpSync, mkdirSync } from 'node:fs'

mkdirSync('build', { recursive: true })
for (const file of ['index.html', 'mark.svg']) cpSync('public/' + file, 'build/' + file)
for (const file of ['index.js', 'market.js', 'index.css', 'assets']) {
  cpSync('src/' + file, 'build/' + file, { recursive: true })
}
console.log('Built PingTrader Web in build/')
