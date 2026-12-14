import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist/film', { recursive: true })
for (const [from, to] of [
  ['film/watch.html', 'index.html'],
  ['docs/media/film-poster.jpg', 'poster.jpg'],
  ['docs/media/odyssey-film-720p.mp4', 'Odyssey.mp4'],
]) copyFileSync(from, 'dist/film/' + to)
