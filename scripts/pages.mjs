import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist/film', { recursive: true })
for (const [from, to] of [
  ['film/watch.html', 'index.html'],
  ['docs/media/launch-poster.jpg', 'poster.jpg'],
  ['docs/media/odyssey-launch.mp4', 'Odyssey.mp4'],
]) copyFileSync(from, 'dist/film/' + to)
