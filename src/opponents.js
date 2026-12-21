import { archivePlans, campaignPlans } from './plans.js'
import tournament from './roster.json' with { type: 'json' }
import figures from './figures.json' with { type: 'json' }
// Arena assignments and playing styles are game design. The archive places Cicada at Relay Line.
// World node, venue, archive key, army, rank, favored piece, camera, sky color, weather.
// Camera coordinates are local to the landmark [distance, height, look height, lateral, depth].
const roster = [
  ['quietPavilions', 'Quiet Pavilions', 'ubik', 'w', 1, 'n', [81, 10, 4, 0, 0], 0xffcda8, 'ash'],
  ['coolingLakes', 'Cooling Lakes', 'aixbt', 'b', 2, 'b', [68, 17, 2, 0, -11], 0x9caaff, 'mist'],
  ['gate', 'Border gate', 'nacho', 'w', 3, 'r', [55, 6, 10, 4, 0], 0xff904d, 'ash'],
  ['roadHead', 'Road head', 'mara-voss', 'b', 4, 'n', [28, 4, 4, -13, 0], 0xc59bff, 'rain'],
  ['testTrack', 'Test Track', 'signalgruppe', 'w', 5, 'p', [65, 12, 3, -8, 0], 0xffb968, 'ash'],
  ['glasshouses', 'Glasshouses', 'luc-verran', 'b', 6, 'p', [93, 19, 10, 0, -25], 0x94f6cd, 'rain'],
  [
    'listeningArray',
    'Listening Array',
    'ines-calder',
    'w',
    7,
    'b',
    [83, 9, 14, 0, -10],
    0xe9a1ff,
    'mist',
  ],
  ['ringEstate', 'Ring Estate', 'lena-varga', 'b', 8, 'q', [77, 9, 14, 0, 0], 0xff94af, 'ash'],
  [
    'weatherRidge',
    'Weather Ridge',
    'ilya-senn',
    'w',
    9,
    'q',
    [66, 50, 48, 0, -53],
    0x98ceff,
    'snow',
  ],
  ['relayLine', 'Relay Line', 'cicada', 'b', 10, 'r', [107, 13, 29, 0, 0], 0x9ceeff, 'rain'],
  ['sanatorium', 'Sanatorium', 'anton-rey', 'w', 11, 'p', [82, 10, 13, 0, -15], 0xb3dedf, 'snow'],
  ['heatWells', 'Heat Wells', 'deux', 'b', 12, 'b', [90, 16, 15, 0, -8], 0xff773f, 'ash'],
  [
    'velodrome',
    'UNT television centre',
    'pale-index',
    'w',
    13,
    'n',
    [94, 10, 22, -9, 0],
    0xffb8e4,
    'mist',
  ],
  [
    'longBaseline',
    'Long Baseline',
    'pavel-oric',
    'b',
    14,
    'b',
    [76, 12, 4, 0, 0],
    0x88ccff,
    'snow',
  ],
  [
    'countingHouse',
    'Counting House',
    'nika-dal',
    'w',
    15,
    'r',
    [85, 10, 17, 0, 0],
    0xffda73,
    'rain',
  ],
  [
    'assembly',
    'Assembly in the Crater',
    'soudure',
    'b',
    16,
    'q',
    [120, 32, 12, 0, 0],
    0xff7959,
    'ash',
  ],
]
export const rivals = roster.map(([id, venue, key, side, rank, favor, shot, sky, weather]) => ({
  id,
  venue,
  ...figures.find((f) => f.key === key),
  side,
  rank,
  favor,
  shot,
  sky,
  weather,
  arena: rank - 1,
  style: archivePlans[key].label,
  plan: archivePlans[key],
}))
export function profile(rank) {
  return {
    depth: Math.min(6, 1 + Math.floor(rank / 3)),
    time: 45 + rank * rank * 7,
    noise: 6 + Math.pow(16 - rank, 2) * 0.62,
    mistake: Math.max(0, 0.37 - 0.035 * rank),
  }
}

// The Open supplies the entrants. Stops are chess venues, with return visits later in the ladder.
const stops = [
  2, 3, 7, 14, 12, 10, 11, 6, 13, 8, 4, 15, 5, 7, 11, 5, 4, 9, 10, 14, 8, 2, 6, 13, 15, 12, 1, 0,
  15,
]
export const ladder = tournament.opponents.map((o, i) => {
  const arena = stops[i]
  const {
    max_depth: depth,
    think_ms: time,
    eval_noise_cp: noise,
    random_move_chance: mistake,
  } = o.engine
  return {
    ...o,
    plan: campaignPlans[o.id],
    arena,
    venue: rivals[arena].venue,
    key: 'open-' + o.id,
    side: i === 26 ? 'b' : i === 27 ? 'w' : i % 2 ? 'w' : 'b',
    rank: i + 1,
    settings: { depth, time, noise, mistake },
  }
})
export const players = [...rivals, ...ladder]
export const frontier = (wins) => {
  const i = ladder.findIndex((r) => !wins.has(r.id))
  return i === -1 ? ladder.length : i
}
export function earn(wins, i) {
  if (frontier(wins) === i && ladder[i]) wins.add(ladder[i].id)
  return frontier(wins)
}
