// Texture transcode for the web build. Run with node tools/maps.cjs SOURCE_DIR.
const sharp = require('sharp')
const { join, resolve } = require('node:path')
const { readFileSync, readdirSync, copyFileSync, existsSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const data = resolve(process.argv[2])
const out = resolve(__dirname, '../public')
const river = resolve(__dirname, '../../../projects/moonlit-river/public/assets')
const canopy = resolve(__dirname, '../../../projects/chameleon/public')

function image(file, index = 0) {
  const buffer = readFileSync(join(data, file + '.glb'))
  const gltf = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)))
  const view = gltf.bufferViews[gltf.images[index].bufferView]
  const start = 28 + buffer.readUInt32LE(12) + (view.byteOffset || 0)
  return buffer.subarray(start, start + view.byteLength)
}

async function convert(input, path, width, alpha, quality = 83) {
  let pic = sharp(input).removeAlpha()
  if (alpha) {
    const mask = await sharp(alpha).resize(width, width).greyscale().raw().toBuffer()
    pic = sharp(await pic.resize(width, width).toBuffer()).joinChannel(mask, {
      raw: { width, height: width, channels: 1 },
    })
  }
  await pic
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 88 })
    .toFile(join(out, path + '.webp'))
}

async function build() {
  for (const id of [
    'weevil',
    'common-housefly',
    'dung-beetle',
    'ladybug',
    'wheat',
    'fennel',
    'sunflower',
    'acorn',
  ]) {
    await convert(image(id), 'specimens/' + id, id === 'wheat' ? 512 : id === 'acorn' ? 512 : 1024, null, 90)
  }
  for (const key of ['weevil', 'common-housefly', 'dung-beetle', 'ladybug', 'wheat', 'fennel']) {
    const width = key === 'wheat' ? 512 : 1024
    const nm = await sharp(image(key, key === 'wheat' ? 1 : 2))
      .resize(width, width)
      .removeAlpha()
      .png()
      .toBuffer()
    const paint = sharp(nm)
    if (key !== 'wheat') {
      const alpha = await sharp(image(key, 1)).extractChannel(1).resize(width, width).raw().toBuffer()
      paint.joinChannel(alpha, { raw: { width, height: width, channels: 1 } })
    }
    await paint.webp({ quality: 88, alphaQuality: 74 }).toFile(join(out, 'specimens', key + '-n.webp'))
  }
  if (process.argv.includes('--specimens')) return
  for (const key of ['root2', 'root', 'clover', 'moss']) {
    const base = join(data, 'plants', key, 'textures')
    const file = readdirSync(base).find((f) => f.includes('_diff_'))
    await convert(
      join(base, file),
      'specimens/' + key,
      512,
      ['moss', 'clover'].includes(key) ? join(data, key + '_alpha.png') : null,
    )
  }
  for (const name of ['gravelly_sand', 'brown_mud_dry']) {
    await convert(join(data, name + '.jpg'), 'earth/' + name, 1024)
    await convert(join(data, name + '_nor_gl.jpg'), 'earth/' + name + '-n', 1024, null, 77)
  }
  execFileSync('convert', [
    join(data, 'garden_nook.hdr'),
    '-colorspace',
    'sRGB',
    '-quality',
    '88',
    join(out, 'earth/garden.webp'),
  ])
  // A standalone source archive already contains the shared conversions.
  if (existsSync(canopy)) {
    execFileSync('convert', [
      join(canopy, 'habitat/rainforest_trail.webp'),
      '-resize',
      '1024x',
      '-quality',
      '83',
      join(out, 'earth/forest.webp'),
    ])
    for (const sample of ['wind.mp3', 'birds.mp3', 'insects.mp3', 'leaf-1.m4a', 'leaf-2.m4a', 'leaf-3.m4a']) {
      copyFileSync(join(canopy, 'sound', sample), join(out, 'sound', sample))
    }
  }
  if (!existsSync(river)) return
  for (const name of ['stone', 'damp_sand']) {
    await convert(join(river, name + '-colour.webp'), 'earth/' + name, name === 'stone' ? 512 : 1024)
    if (name !== 'stone') await convert(join(river, name + '-normal.webp'), 'earth/' + name + '-n', 768)
  }
  copyFileSync(join(river, 'rocks.glb'), join(out, 'earth/rocks.glb'))
}
build().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
