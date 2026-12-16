// Gera versões menores (WebP) das fotos em media/versoes/ e o índice versoes.json.
// O nome vem do conteúdo da foto: fotos iguais em pastas diferentes viram um arquivo só,
// e trocar uma foto gera um nome novo (por isso o navegador pode guardar em cache à vontade).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const MEDIA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'media')
const FOTOS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif'])
const LARGURAS = { pequena: 200, media: 480, grande: 1080 } // bolinha, grade do perfil, feed/stories

export async function gerarVersoes() {
  const destino = path.join(MEDIA, 'versoes')
  fs.mkdirSync(destino, { recursive: true })
  const indice = {}
  const emUso = new Set(['versoes.json'])

  for (const pasta of ['stories', 'reels', 'posts']) {
    const dir = path.join(MEDIA, pasta)
    if (!fs.existsSync(dir)) continue
    for (const arquivo of fs.readdirSync(dir).sort()) {
      if (!FOTOS.has(path.extname(arquivo).toLowerCase())) continue
      const original = fs.readFileSync(path.join(dir, arquivo))
      const hash = crypto.createHash('sha256').update(original).digest('hex').slice(0, 16)
      const item = {}
      for (const [nome, largura] of Object.entries(LARGURAS)) {
        const versao = `${hash}-${largura}.webp`
        const saida = path.join(destino, versao)
        if (!fs.existsSync(saida)) {
          const data = await sharp(original)
            .rotate() // respeita a orientação da câmera
            .resize({ width: largura, withoutEnlargement: true })
            .webp({ quality: 78 })
            .toBuffer()
          fs.writeFileSync(saida, data)
        }
        emUso.add(versao)
        item[nome] = `versoes/${versao}`
      }
      const { width, height } = await sharp(fs.readFileSync(path.join(destino, path.basename(item.grande)))).metadata()
      indice[`${pasta}/${arquivo}`] = { ...item, largura: width, altura: height }
    }
  }

  // tira as versões de fotos que não existem mais
  for (const f of fs.readdirSync(destino)) if (!emUso.has(f)) fs.rmSync(path.join(destino, f))
  fs.writeFileSync(path.join(destino, 'versoes.json'), JSON.stringify(indice, null, 2))
  console.log(`Versões menores prontas: ${Object.keys(indice).length} fotos.`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await gerarVersoes()
