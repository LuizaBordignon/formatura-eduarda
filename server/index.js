import express from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

try { process.loadEnvFile() } catch { /* .env é opcional */ }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MEDIA = path.join(ROOT, 'media')
const DIST = path.join(ROOT, 'dist')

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

function lerConfig() {
  try {
    return JSON.parse(fs.readFileSync(path.join(MEDIA, 'conteudo.json'), 'utf8'))
  } catch {
    return {}
  }
}

function listarPasta(pasta, itens = {}) {
  const dir = path.join(MEDIA, pasta)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((f) => {
      const ext = path.extname(f).toLowerCase()
      return IMAGENS.has(ext) || VIDEOS.has(ext)
    })
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
    .map((arquivo) => {
      const chave = `${pasta}/${arquivo}`
      const extra = itens[chave] || {}
      return {
        id: chave,
        tipo: VIDEOS.has(path.extname(arquivo).toLowerCase()) ? 'video' : 'imagem',
        src: `/media/${pasta}/${encodeURIComponent(arquivo)}`,
        autor: extra.autor || nomeDoArquivo(arquivo),
        legenda: extra.legenda || '',
      }
    })
}

function acharAvatar() {
  const arquivo = fs.existsSync(MEDIA) &&
    fs.readdirSync(MEDIA).find((f) => path.parse(f).name === 'perfil' && IMAGENS.has(path.extname(f).toLowerCase()))
  return arquivo ? `/media/${encodeURIComponent(arquivo)}` : null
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

app.get('/api/conteudo', exigirLogin, (_req, res) => {
  const config = lerConfig()
  const itens = config.itens || {}
  res.json({
    perfil: {
      nome: 'Eduarda',
      usuario: USUARIO,
      bio: 'Formanda 2026',
      ...config.perfil,
      avatar: acharAvatar(),
    },
    boasVindas: config.boasVindas || 'Você conseguiu! A família inteira preparou um cantinho cheio de carinho só pra você.',
    stories: listarPasta('stories', itens),
    reels: listarPasta('reels', itens),
    posts: listarPasta('posts', itens),
  })
})

// fotos e vídeos só para quem está logada
app.use('/media', exigirLogin, express.static(MEDIA, { maxAge: '1h' }))

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
}

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`)
})
