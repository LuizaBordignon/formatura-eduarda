// Envia a pasta media/ inteira para o bucket do Cloudflare R2.
// Uso: npm run enviar-midia   (lê as chaves R2_* do arquivo .env)
// Antes, gera as versões menores das fotos (media/versoes/).
// Arquivos que já estão lá com o mesmo tamanho e cache são pulados; os .json vão sempre.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { clienteR2 } from '../server/armazenamento.js'
import { gerarVersoes } from './gerar-versoes.js'

try { process.loadEnvFile() } catch { /* .env é opcional */ }

const MEDIA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'media')
const BUCKET = process.env.R2_BUCKET
const TIPOS = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.json': 'application/json',
}

const faltando = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'].filter((v) => !process.env[v])
if (faltando.length) {
  console.error(`Faltam no .env: ${faltando.join(', ')}`)
  process.exit(1)
}

function listarArquivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = path.join(dir, e.name)
    if (e.isDirectory()) return listarArquivos(caminho)
    return TIPOS[path.extname(e.name).toLowerCase()] ? [caminho] : []
  })
}

// As versões têm nome único por conteúdo, então podem ficar guardadas por bem mais tempo.
function cacheDe(chave) {
  if (chave.endsWith('.json')) return 'no-cache'
  return chave.startsWith('versoes/') ? 'private, max-age=31536000, immutable' : 'private, max-age=86400'
}

await gerarVersoes()

const cliente = clienteR2()
// os .json por último: o índice só muda depois que as fotos dele já chegaram
const arquivos = listarArquivos(MEDIA).sort((a, b) => a.endsWith('.json') - b.endsWith('.json'))
let enviados = 0
let pulados = 0

for (const caminho of arquivos) {
  const chave = path.relative(MEDIA, caminho).split(path.sep).join('/')
  const tamanho = fs.statSync(caminho).size

  const cache = cacheDe(chave)

  const existente = await cliente.send(new HeadObjectCommand({ Bucket: BUCKET, Key: chave })).catch(() => null)
  if (!chave.endsWith('.json') && existente?.ContentLength === tamanho && existente.CacheControl === cache) {
    pulados++
    continue
  }

  process.stdout.write(`Enviando ${chave} (${(tamanho / 1024 / 1024).toFixed(1)} MB)... `)
  await cliente.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: chave,
    Body: fs.readFileSync(caminho),
    ContentType: TIPOS[path.extname(caminho).toLowerCase()],
    CacheControl: cache,
  }))
  console.log('ok')
  enviados++
}

console.log(`\nPronto! ${enviados} enviados, ${pulados} já estavam lá.`)
