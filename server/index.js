import express from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { criarArmazenamento } from './armazenamento.js'

try { process.loadEnvFile() } catch { /* .env é opcional */ }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MEDIA = path.join(ROOT, 'media')
const DIST = path.join(ROOT, 'dist')
const armazenamento = criarArmazenamento(MEDIA)

const PORT = Number(process.env.PORT) || 3001
const USUARIO = (process.env.USUARIO || 'eduarda').trim().toLowerCase()
const SEGREDO = process.env.SEGREDO || crypto.randomBytes(32).toString('hex')
const DURACAO_SESSAO = 1000 * 60 * 60 * 24 * 30 // 30 dias

const IMAGENS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg'])
const VIDEOS = new Set(['.mp4', '.webm', '.mov', '.m4v'])

// ---------- sessão ----------

const assinar = (texto) => crypto.createHmac('sha256', SEGREDO).update(texto).digest('base64url')

function criarToken(usuario) {
  const dados = `${usuario}.${Date.now() + DURACAO_SESSAO}`
  return `${dados}.${assinar(dados)}`
}

function validarToken(token = '') {
  const partes = token.split('.')
  if (partes.length !== 3) return null
  const [usuario, expira, assinatura] = partes
  const esperada = assinar(`${usuario}.${expira}`)
  if (assinatura.length !== esperada.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperada))) return null
  if (Number(expira) < Date.now()) return null
  return usuario
}

function lerCookie(req, nome) {
  for (const par of (req.headers.cookie || '').split(';')) {
    const [chave, ...resto] = par.trim().split('=')
    if (chave === nome) return decodeURIComponent(resto.join('='))
  }
  return ''
}

function exigirLogin(req, res, next) {
  const usuario = validarToken(lerCookie(req, 'sessao'))
  if (!usuario) return res.status(401).json({ erro: 'Faça login para continuar.' })
  req.usuario = usuario
  next()
}

// ---------- conteúdo ----------

// "02-vovo_maria.mp4" -> "Vovo Maria"
function nomeDoArquivo(arquivo) {
  return path.parse(arquivo).name
    .replace(/^\d+[\s._-]*/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/(^|\s)(\p{L})/gu, (_, espaco, l) => espaco + l.toUpperCase())
}

// conteudo.json: primeiro o que estiver no armazenamento, senão o do repositório
async function lerConfig() {
  const texto = (await armazenamento.lerTexto('conteudo.json')) ??
    (fs.existsSync(path.join(MEDIA, 'conteudo.json')) ? fs.readFileSync(path.join(MEDIA, 'conteudo.json'), 'utf8') : null)
  try {
    return JSON.parse(texto) || {}
  } catch {
    return {}
  }
}

// versoes.json: versões menores de cada foto (npm run gerar-versoes). Sem ele, usa as originais.
async function lerVersoes() {
  try {
    return JSON.parse(await armazenamento.lerTexto('versoes/versoes.json')) || {}
  } catch {
    return {}
  }
}

async function listarPasta(pasta, itens = {}, versoes = {}) {
  const arquivos = (await armazenamento.listar(pasta))
    .filter((f) => {
      const ext = path.extname(f).toLowerCase()
      return IMAGENS.has(ext) || VIDEOS.has(ext)
    })
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  return Promise.all(arquivos.map(async (arquivo) => {
    const chave = `${pasta}/${arquivo}`
    const extra = itens[chave] || {}
    const v = versoes[chave]
    const src = await armazenamento.url(chave)
    const url = (nome) => (v?.[nome] ? armazenamento.url(v[nome]) : src)
    return {
      id: chave,
      tipo: VIDEOS.has(path.extname(arquivo).toLowerCase()) ? 'video' : 'imagem',
      src,
      pequena: await url('pequena'),
      media: await url('media'),
      grande: await url('grande'),
      largura: v?.largura,
      altura: v?.altura,
      autor: extra.autor || nomeDoArquivo(arquivo),
      legenda: extra.legenda || '',
    }
  }))
}

async function acharAvatar() {
  const arquivo = (await armazenamento.listar(''))
    .find((f) => path.parse(f).name === 'perfil' && IMAGENS.has(path.extname(f).toLowerCase()))
  return arquivo ? armazenamento.url(arquivo) : null
}

// ---------- app ----------

const app = express()
app.set('trust proxy', 1) // atrás do proxy (Dokploy/Traefik), para saber se é https
app.use(express.json())

app.post('/api/login', (req, res) => {
  // qualquer usuário e senha entram; só não pode deixar em branco
  const usuario = String(req.body?.usuario || '').trim()
  const senha = String(req.body?.senha || '')
  if (!usuario || !senha) {
    return res.status(400).json({ erro: 'Preencha o usuário e a senha.' })
  }
  res.cookie('sessao', criarToken(USUARIO), {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: DURACAO_SESSAO,
  })
  res.json({ ok: true })
})

app.post('/api/logout', (_req, res) => {
  res.clearCookie('sessao')
  res.json({ ok: true })
})

app.get('/api/me', exigirLogin, (req, res) => res.json({ usuario: req.usuario }))

app.get('/api/conteudo', exigirLogin, async (_req, res) => {
  try {
    const [config, versoes] = await Promise.all([lerConfig(), lerVersoes()])
    const itens = config.itens || {}
    const [avatar, stories, reels, posts] = await Promise.all([
      acharAvatar(),
      listarPasta('stories', itens, versoes),
      listarPasta('reels', itens, versoes),
      listarPasta('posts', itens, versoes),
    ])
    res.json({
      perfil: {
        nome: 'Eduarda',
        usuario: USUARIO,
        bio: 'Formanda 2026',
        ...config.perfil,
        avatar,
      },
      boasVindas: config.boasVindas || 'Você conseguiu! A família inteira preparou um cantinho cheio de carinho só pra você.',
      stories,
      reels,
      posts,
    })
  } catch (err) {
    console.error('Erro ao carregar o conteúdo:', err)
    res.status(500).json({ erro: 'Não consegui carregar as fotos agora.' })
  }
})

// fotos e vídeos só para quem está logada
app.use('/media', exigirLogin, express.static(MEDIA, { maxAge: '1h' }))

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
}

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`)
  console.log(`Fotos e vídeos vindo de: ${armazenamento.nome}`)
})
