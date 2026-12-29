// Compare colors in OKLab. Reserve all supplied colors before filling gaps.
function sample(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.41222147*r + 0.53633254*g + 0.05144599*b)
  const m = Math.cbrt(0.2119035*r + 0.68069955*g + 0.10739696*b)
  const s = Math.cbrt(0.08830246*r + 0.28171884*g + 0.6299787*b)
  return {
    hex,
    y: 0.2126*r + 0.7152*g + 0.0722*b,
    L: 0.21045426*l + 0.79361779*m - 0.00407205*s,
    a: 1.9779985*l - 2.4285922*m + 0.4505937*s,
    b: 0.025904*l + 0.78277177*m - 0.80867577*s,
  }
}

function distance(x, y) {
  return (x.L-y.L)**2 + (x.a-y.a)**2 + (x.b-y.b)**2
}

function assignColors(lines, routes, ids) {
  if (!ids.size) return
  const pool = []
  for (let n = 0; n < 4096; n++) {
    const hex = n.toString(16).padStart(3, '0').replace(/./g, '$&$&')
    const c = sample('#' + hex.toUpperCase())
    if (c.L >= 0.34 && c.L <= 0.82 && c.a*c.a + c.b*c.b > 0.003)
      pool.push(c)
  }
  const used = []
  function reserve(c) {
    used.push(c)
    for (const p of pool) p.min = Math.min(p.min ?? Infinity, distance(c, p))
  }
  for (const [id, line] of Object.entries(lines)) {
    if (!ids.has(id) && /^#[a-f0-9]{6}$/i.test(line.color)) reserve(sample(line.color))
  }
  for (const id of ids) {
    const line = lines[id]
    const preferred = sample(line.color)
    // Keep an existing swatch if distinct, otherwise maximize its nearest gap.
    const c = used.every(p => distance(p, preferred) >= 0.14**2)
      ? preferred
      : pool.reduce((best, p) => p.min > best.min ? p : best)
    reserve(c)
    if (line.backgroundColor === line.color) {
      line.backgroundColor = c.hex
      line.textColor = c.y > 0.179 ? '#000000' : '#FFFFFF'
    }
    line.color = c.hex
  }
  for (const {properties} of routes) {
    if (ids.has(properties.line)) properties.color = lines[properties.line].color
  }
}

module.exports = { assignColors, sample, distance }
