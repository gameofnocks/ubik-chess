// The first pose is the straight-on view. Head centers and headroom differ
// between the 2752 × 1536 source layouts, even for alternate outfits.
const framing = {
  '0xwives': [352, 110],
  aixbt: [386, 130, 536],
  'aurelian-voss': [340, 110],
  cicada: [338, 80, 520],
  'cryptohoops-alt': [338, 100],
  cryptohoops: [338, 110],
  dor: [351, 110],
  el: [326, 64],
  greeco: [341, 96],
  'headroom-alt': [378, 80],
  headroom: [370, 80],
  jadi: [348, 100],
  nacho: [352, 100],
  'omar-alt': [341, 110, 520],
  omar: [344, 80],
  'ottokar-brenn': [354, 110],
  'plain-1': [354, 80],
  'rel-op': [351, 110],
  rxbt: [366, 105],
  ryutora: [346, 110],
  spermcapital: [342, 110],
  'stjepan-alt': [350, 100, 592],
  stjepan: [346, 90],
  'teo-lisk': [352, 110],
  'the-agent': [333, 100],
  'the-archivist': [365, 100],
  'the-clerk': [346, 100],
  'the-oracle': [356, 100],
  top: [329, 60],
  ubik: [354, 100],
  'vera-kolm': [352, 110],
  'wasim-khan': [345, 110],
  zedd: [342, 70],
}

export function frontFrame(path) {
  const id = path.replace(/^sheets\//, '').replace(/\.jpg$/, '')
  const [cx, top, width = 464] = framing[id] ?? [350, 100]
  return [cx - width / 2, Math.max(0, top - Math.round(width * 0.115)), width, width * 1.25]
}

// Only the selected pose is ever painted, including while switching outfits.
export async function renderPortrait(canvas, path, src) {
  canvas.dataset.pose = path
  const image = new Image()
  image.src = src
  await image.decode()
  if (canvas.dataset.pose !== path) return
  const [x, y, w, h] = frontFrame(path)
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(image, x, y, w, h, 0, 0, w, h)
}
