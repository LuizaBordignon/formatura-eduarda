// Envia a pasta media/ inteira para o bucket do Cloudflare R2.
// Uso: npm run enviar-midia   (lê as chaves R2_* do arquivo .env)
// Arquivos que já estão lá com o mesmo tamanho são pulados.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { clienteR2 } from '../server/armazenamento.js'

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

const cliente = clienteR2()
const arquivos = listarArquivos(MEDIA)
let enviados = 0
let pulados = 0

for (const caminho of arquivos) {
  const chave = path.relative(MEDIA, caminho).split(path.sep).join('/')
  const tamanho = fs.statSync(caminho).size

  const existente = await cliente.send(new HeadObjectCommand({ Bucket: BUCKET, Key: chave })).catch(() => null)
  if (existente?.ContentLength === tamanho) {
    pulados++
    continue
  }

  process.stdout.write(`Enviando ${chave} (${(tamanho / 1024 / 1024).toFixed(1)} MB)... `)
  await cliente.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: chave,
    Body: fs.readFileSync(caminho),
    ContentType: TIPOS[path.extname(caminho).toLowerCase()],
  }))
  console.log('ok')
  enviados++
}

console.log(`\nPronto! ${enviados} enviados, ${pulados} já estavam lá.`)
