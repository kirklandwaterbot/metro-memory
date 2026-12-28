import type { DataFeature } from './types.ts'
import type { ManualComplexSelector } from './manualComplexes.ts'
import { repairMojibakeString } from './repairMojibake.ts'

// Source labels, scoped to the parent map. Qualify names shared by different stations.
export const transferGroups: Record<string, (string | ManualComplexSelector)[][]> = {
  'algiers': [
    ['Les fusillés (المعدومين)', 'Ruisseau (العناصر)'],
  ],
  'baku': [
    ['28 May', 'Cəfər Cabbarlı'],
  ],
  'bangkok': [
    ['Mo Chit (หมอชิต)', 'Chatuchak Park (สวนจตุจักร)'],
    ['Sukhumvit (สุขุมวิท)', { name: 'Asok (อโศก)', line: 'BangkokBTSSukhumvit' }],
    ['Si Lom (สีลม)', 'Sala Daeng (ศาลาแดง)'],
    ['Phahon Yothin (พหลโยธิน)', 'Ha Yaek Lat Phrao (ห้าแยกลาดพร้าว)'],
    ['Phetchaburi (เพชรบุรี)', { name: 'Makkasan (มักกะสัน)', line: 'BangkokARL' }],
    ['Bang Sue (บางซื่อ)', 'Bang Sue (Krung Thep Aphiwat) (กรุงเทพอภิวัฒน์)'],
  ],
  'barcelona': [
    ['Pl. Molina', 'Sant Gervasi'],
  ],
  'brussels': [
    ['Elisabeth', 'Simonis'],
  ],
  'buenos-aires': [
    ['Plaza Miserere', 'Once - 30 de Diciembre'],
    [{ name: 'Pueyrredón', line: 'BAB' }, 'Corrientes'],
    [{ name: 'Pueyrredón', line: 'BAD' }, 'Santa Fe - Carlos Jáuregui'],
    ['Diagonal Norte', 'Carlos Pellegrini', '9 de Julio'],
    ['Perú', 'Catedral', 'Bolívar'],
    ['Lima', 'Avenida de Mayo'],
    ['Leandro N. Alem', 'Correo Central'],
    ['Jujuy', 'Humberto I'],
    ['Plaza de los Virreyes - Eva Perón', 'Intendente Saguier'],
  ],
  'california-state': [
    ['Powell Street', 'Powell'],
    ['Montgomery Street', 'Montgomery'],
    [{ name: 'Civic Center', linePrefix: 'BART' }, 'Civic Center/UN Plaza'],
    ['San Jose Diridon', { name: 'San Jose', line: 'ACE' }],
    ['San Francisco International Airport', 'Garage G / BART'],
    ['Santa Fe Depot', 'San Diego - Santa Fe Depot'],
  ],
  'changsha': [
    ['Huanghua Airport Terminal 1 & 2', 'Huanghua Airport'],
  ],
  'chicago': [
    ['LaSalle Street', 'LaSalle'],
    ['Main Street (Evanston)', { name: 'Main', line: 'CTAMetroPurpleLine' }],
    [{ name: "O'Hare", line: 'CTAMetroBlueLine' }, { name: 'Terminal 2', line: 'ChicagoATS' }],
  ],
  'dc': [
    ['King St-Old Town', 'Alexandria'],
  ],
  'dublin': [
    ['Abbey Street', 'Marlborough', "O'Connell - GPO"],
  ],
  'florida-state': [
    ['Miami International Airport', 'Miami Airport', 'Miami Intermodal Center'],
    ['Historic Overtown/Lyric Theatre', 'MiamiCentral'],
  ],
  'gba': [
    [{ name: 'Central (中環總站)', line: 'ISL' }, { name: 'Central (中環總站)', line: 'TWL' }, { name: 'Hong Kong (香港)', line: 'TCL' }, { name: 'Hong Kong (香港)', line: 'AEL' }],
    ['Airport North (机场北)', 'Shenzhen Airport North (深圳机场北)'],
    ['Pingshan (坪山)', 'Pingshan High-speed Railway Station (坪山高铁站)'],
    ['Airport East (Terminal 3) (机场东（3号航站楼）)', 'Baiyun Airport East (白云机场东)'],
    ['Humen Railway Station (虎门火车站)', { name: 'Humen North (虎门北)', line: 'prdir_suishen' }, 'Humen (虎门)'],
    ['Guanlan (观澜)', 'Xinlan (新澜)'],
  ],
  'istanbul': [
    ['Bağcılar', 'Bağcılar Meydan'],
  ],
  'kharkiv': [
    ['Maidan Konstytutsii', 'Istorychnyi Muzei'],
    ['Universytet', 'Derzhprom'],
    ['Sportyvna', 'Metrobudivnykiv'],
  ],
  'kuala-lumpur': [
    ['Putrajaya Sentral', 'Putrajaya & Cyberjaya'],
    ['Plaza Rakyat', 'Merdeka'],
    ['KL Sentral', 'Muzium Negara'],
    ['Bukit Bintang', 'Pavilion Kuala Lumpur-Bukit Bintang'],
  ],
  'london': [
    ['Bank', 'Monument'],
    ['Bow Church', 'Bow Road'],
    ['Tower Gateway', 'Tower Hill'],
    ['Hackney Central', 'Hackney Downs'],
    ['White City', 'Wood Lane'],
    ['Liverpool Street', 'Moorgate'],
    ['Canary Wharf', 'Heron Quays'],
  ],
  'moscow': [
    ['Sevastopolskaya', 'Kakhovskaya'],
    ['Bulvar Dmitriya Donskogo', 'Ulitsa Starokachalovskaya'],
    ['Leninsky Prospekt', 'Ploshchad Gagarina'],
    ['Cherkizovskaya', 'Lokomotiv'],
    ['Teatralnaya', 'Okhotny Ryad', 'Ploshchad Revolyutsii'],
    ['Aleksandrovsky Sad', 'Biblioteka Imeni Lenina', 'Borovitskaya', { name: 'Arbatskaya', line: 'MOS3' }],
    ['Tverskaya', 'Pushkinskaya', 'Chekhovskaya'],
    ['Chistye Prudy', 'Turgenevskaya', 'Sretensky Bulvar'],
    ['Lubyanka', 'Kuznetsky Most'],
    ['Kurskaya', 'Chkalovskaya'],
    ['Taganskaya', 'Marksistskaya'],
    ['Barrikadnaya', 'Krasnopresnenskaya'],
    ['Sportivnaya', 'Luzhniki'],
    ['Novokuznetskaya', 'Tretyakovskaya'],
    ['Dobryninskaya', 'Serpukhovskaya'],
  ],
  'nanjing': [
    ['Aoti East', 'Aotizhongxindongmen'],
  ],
  'nyc': [
    ['Grand Central - 42 St', 'Grand Central Madison', 'Grand Central'],
    ['Woodside - 61 St', 'Woodside'],
    ['Atlantic Av - Barclays Ctr', 'Atlantic Terminal'],
    ['Brooklyn Bridge - City Hall', { name: 'Chambers St', line: 'NewYorkSubwayJ' }, { name: 'Chambers St', line: 'NewYorkSubwayZ' }],
    ['Newark Airport', 'RailLink Station'],
    ['New Haven', 'New Haven Union Station'],
    ['14 St', '6 Av - 14 St'],
    ['Newark Broad St', { name: 'Broad St', line: 'NJTLRNewarkBroad' }],
    [{ name: 'E 22 St', line: 'NJTLR8thStHoboken' }, { name: '22 St', line: 'NJTLRBayonneFlyer' }],
    [{ name: 'E 34 St', line: 'NJTLR8thStHoboken' }, { name: '34 St', line: 'NJTLRBayonneFlyer' }],
    [{ name: 'E 45 St', line: 'NJTLR8thStHoboken' }, { name: '45 St', line: 'NJTLRBayonneFlyer' }],
  ],
  'osaka-kobe': [
    ['Umeda (梅田)', 'Nishi-Umeda (西梅田)', 'Higashi-Umeda (東梅田)'],
    ['Sannomiya (三宮)', 'Sannomiya-Hanadokeimae (三宮・花時計前)'],
  ],
  'philly': [
    ['15th', '15th St/City Hall'],
    ['69th Street Transportation Center', '69th St Transit Center'],
    ['8th', '8th & Market'],
    ['11th', 'Jefferson'],
    ['40th', '40th-Market', '40th St & Filbert St'],
    ['49th St & Woodland Av', 'Woodland Av & 49th St'],
    ['Lancaster Av & Girard Av', 'Girard Av & Lancaster Av'],
    ['Broad-Girard', 'Girard Av & Broad St'],
    ['Front-Girard', 'Girard Av & Front St'],
  ],
  'saint-petersburg': [
    ['Kirovsky Zavod', 'Putilovskaya'],
    ['Sennaya Ploshchad', 'Sadovaya', 'Spasskaya'],
    ['Pushkinskaya', 'Zvenigorodskaya'],
    ['Nevsky Prospekt', 'Gostiny Dvor'],
    ['Mayakovskaya', 'Ploshchad Vosstaniya'],
    ['Vladimirskaya', 'Dostoyevskaya'],
  ],
  'tokyo': [
    ['Kasuga (春日)', 'Korakuen (後楽園)'],
    ['Awajicho (淡路町)', 'ToeiSubway (小川町 Ogawamachi)', 'Shin-ochanomizu (新御茶ノ水)'],
    ['Ueno-okachimachi (上野御徒町)', 'Ueno-hirokoji (上野広小路)', 'Naka-okachimachi (仲御徒町)'],
    ['Nagatacho (永田町)', 'Akasaka-mitsuke (赤坂見附)'],
    ['Tameike-sanno (溜池山王)', 'Kokkai-gijidomae (国会議事堂前)'],
    ['Hibiya (日比谷)', 'Yurakucho (有楽町)'],
    ['Toranomon (虎ノ門)', 'Toranomon-hills (虎ノ門ヒルズ)'],
    ['Higashi-nihombashi (東日本橋)', 'Bakuro-yokoyama (馬喰横山)'],
    ['Ningyocho (人形町)', 'Suitengumae (水天宮前)'],
    ['Tsukiji (築地)', 'Shintomicho (新富町)'],
    ['Ginza (銀座)', 'Ginza-itchome (銀座一丁目)'],
    ['Kokusai-tenjijo (国際展示場)', 'Ariake (有明)'],
    ['Shinjuku (新宿)', 'Shinjuku-nishiguchi (新宿西口)'],
  ],
}

type Stop = { id: number; lng: number; lat: number; line?: string }

const key = (name: string) => repairMojibakeString(name).trim().toLowerCase()

// Distance only rejects unrelated namesakes. It never establishes a transfer.
const nearby = (a: Stop, b: Stop) => {
  const dx = (a.lng - b.lng) * Math.cos((a.lat + b.lat) * Math.PI / 360)
  return Math.hypot(dx, a.lat - b.lat) * 111320 <= 1200
}

export function linkStationTransfers(
  features: readonly DataFeature[],
  parent: string,
  manual: ManualComplexSelector[][],
  union: (a: number, b: number) => void,
) {
  const primary = new Map<string, Stop[]>()
  const aliases = new Map<string, Stop[]>()
  const links: [Stop, string][] = []
  const wanted = new Set(manual.flat().map(({ name }) => key(name)))
  const stops: [Stop, DataFeature['properties']][] = []

  for (const { id, geometry, properties } of features) {
    if (geometry?.type !== 'Point' || typeof id !== 'number') continue
    const [lng, lat] = geometry.coordinates
    const stop = { id, lng, lat, line: properties.line }
    stops.push([stop, properties])
    const name = key(properties.name ?? '')
    if (name) {
      if (!primary.has(name)) primary.set(name, [])
      primary.get(name)!.push(stop)
    }
    if (!Array.isArray(properties.connections)) continue
    for (const target of properties.connections) {
      if (typeof target !== 'string' || !target.trim()) continue
      wanted.add(key(target))
      links.push([stop, key(target)])
    }
  }

  for (const [stop, props] of stops) {
    const names = Array.isArray(props.alternate_names) ? props.alternate_names : []
    for (const label of new Set([props.long_name, props.short_name, ...names])) {
      if (typeof label !== 'string') continue
      const name = key(label)
      if (!wanted.has(name)) continue
      if (!aliases.has(name)) aliases.set(name, [])
      aliases.get(name)!.push(stop)
    }
  }

  for (const [source, target] of links) {
    const matches = (other: Stop) => source.id !== other.id &&
      (!source.line || source.line !== other.line) && nearby(source, other)
    const exact = primary.get(target)?.filter(matches) ?? []
    const targets = exact.length ? exact : aliases.get(target)?.filter(matches)
    targets?.forEach((other) => union(source.id, other.id))
  }

  function connect(group: (string | ManualComplexSelector)[], allowAliases: boolean) {
    const matched = group.map((entry) => {
      const selector = typeof entry === 'string' ? { name: entry } : entry
      const name = key(selector.name)
      const onLine = (stop: Stop) =>
        (!selector.line || stop.line === selector.line) &&
        (!selector.linePrefix || stop.line?.startsWith(selector.linePrefix))
      const exact = primary.get(name)?.filter(onLine) ?? []
      if (exact.length || !allowAliases) return exact
      return aliases.get(name)?.filter(onLine) ?? []
    })
    // A mini map can contain only part of an interchange.
    matched.forEach((members, i) => {
      for (const left of members) {
        for (const others of matched.slice(i + 1)) {
          for (const right of others) {
            if (left.id !== right.id && nearby(left, right)) union(left.id, right.id)
          }
        }
      }
    })
  }

  for (const group of manual) connect(group, true)
  for (const group of transferGroups[parent] ?? []) connect(group, false)
}
