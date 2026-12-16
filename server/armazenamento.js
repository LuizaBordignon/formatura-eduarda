import fs from 'node:fs'
import path from 'node:path'
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const UM_DIA = 24 * 60 * 60 * 1000
const JANELA = 3 * UM_DIA // por quanto tempo o link continua igual

export function clienteR2() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env
  // aceita só o ID ou o endpoint inteiro (https://<id>.r2.cloudflarestorage.com/...)
  const conta = R2_ACCOUNT_ID.trim().replace(/^https?:\/\//, '').split(/[./]/)[0]
  return new S3Client({
    region: 'auto',
    endpoint: `https://${conta}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  })
}

// Sem R2 configurado, usa a pasta media/ local (bom para testar no computador).
export function criarArmazenamento(pastaLocal) {
  return process.env.R2_BUCKET ? r2(process.env.R2_BUCKET) : local(pastaLocal)
}

function local(raiz) {
  return {
    nome: `pasta ${raiz}`,
    async listar(pasta) {
      const dir = path.join(raiz, pasta)
      if (!fs.existsSync(dir)) return []
      return fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile())
    },
    async url(chave) {
      return `/media/${chave.split('/').map(encodeURIComponent).join('/')}`
    },
    async lerTexto(chave) {
      try { return fs.readFileSync(path.join(raiz, chave), 'utf8') } catch { return null }
    },
  }
}

function r2(bucket) {
  const cliente = clienteR2()
  return {
    nome: `R2 (${bucket})`,
    async listar(pasta) {
      const prefixo = pasta ? `${pasta}/` : ''
      const arquivos = []
      let continuar
      do {
        const r = await cliente.send(new ListObjectsV2Command({
          Bucket: bucket, Prefix: prefixo, Delimiter: '/', ContinuationToken: continuar,
        }))
        for (const obj of r.Contents || []) arquivos.push(obj.Key.slice(prefixo.length))
        continuar = r.NextContinuationToken
      } while (continuar)
      return arquivos.filter(Boolean)
    },
    // link temporário direto do R2; a data é arredondada para 3 dias, para o link
    // não mudar e o navegador usar o cache. Vale 7 dias (máximo do R2), então sempre sobram pelo menos 4.
    async url(chave) {
      const signingDate = new Date(Math.floor(Date.now() / JANELA) * JANELA)
      return getSignedUrl(cliente, new GetObjectCommand({ Bucket: bucket, Key: chave }), {
        expiresIn: 7 * 24 * 60 * 60,
        signingDate,
      })
    },
    async lerTexto(chave) {
      try {
        const r = await cliente.send(new GetObjectCommand({ Bucket: bucket, Key: chave }))
        return await r.Body.transformToString('utf8')
      } catch {
        return null
      }
    },
  }
}
