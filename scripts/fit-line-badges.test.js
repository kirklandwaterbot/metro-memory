const test = require('node:test')
const assert = require('node:assert/strict')
const { measure } = require('./fit-line-badges')
const path = require('node:path')

const badge = (file) => measure(path.join(__dirname, '../public/images', file), true)

test('São Paulo has sharp corners, including double-digit lines', async () => {
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17]) {
    const fit = await badge(`south-america/brazil/sao-paulo/SP${id}.png`)
    assert.equal(fit.radius, 0)
  }
})

test('Sydney SVG and PNG tiles retain rounded corners after margin removal', async () => {
  for (const file of ['T1.svg', 'L1.png']) {
    const fit = await badge('oceania/australia/sydney/' + file)
    assert.ok(fit.radius > 0 && fit.radius < 0.2)
    assert.ok(fit.crop[2] < 0.95)
  }
})

test('a round Osaka logo stays round on a square canvas', async () => {
  assert.equal((await badge('asia/japan/osaka-kobe/OSM.png')).radius, undefined)
})
