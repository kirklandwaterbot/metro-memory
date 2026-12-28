// Sweep west to east. Once the longitude gap exceeds the radius, all
// remaining points are too far east. Keep the game's degree-based metric.
export function forEachNearbyStationPair<T extends { lng: number; lat: number }>(
  points: readonly T[],
  radius: number,
  visit: (left: T, right: T) => void,
) {
  const sorted = points
    .filter((point) => Number.isFinite(point.lng) && Number.isFinite(point.lat))
    .sort((a, b) => a.lng - b.lng)
  for (let i = 0; i < sorted.length; i++) {
    const left = sorted[i]
    for (let j = i + 1; j < sorted.length; j++) {
      const right = sorted[j]
      const dx = right.lng - left.lng
      if (dx > radius) break
      const dy = right.lat - left.lat
      if (Math.abs(dy) <= radius && Math.hypot(dx, dy) <= radius) visit(left, right)
    }
  }
}
