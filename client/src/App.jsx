import { useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './components/Login.jsx'
import BoasVindas from './components/BoasVindas.jsx'
import Stories from './components/Stories.jsx'
import Feed from './components/Feed.jsx'
import Reels from './components/Reels.jsx'
import Perfil from './components/Perfil.jsx'
import NavBar from './components/NavBar.jsx'

export default function App() {
  const [etapa, setEtapa] = useState('carregando') // carregando | login | boasvindas | app
  const [conteudo, setConteudo] = useState(null)
  const [aba, setAba] = useState('inicio')
  const [storyAberto, setStoryAberto] = useState(null) // índice do story aberto

  async function carregar(depois) {
    try {
      setConteudo(await api.conteudo())
      setEtapa(depois)
    } catch {
      setEtapa('login')
    }
  }

  useEffect(() => {
    api.eu().then(() => carregar('app')).catch(() => setEtapa('login'))
  }, [])

  async function sair() {
    await api.sair().catch(() => {})
    setConteudo(null)
    setAba('inicio')
    setEtapa('login')
  }

  // depois do login: parabéns -> stories -> feed (o balão leva aos reels)
  function comecarSurpresa() {
    setEtapa('app')
    if (conteudo.stories.length) setStoryAberto(0)
  }

  if (etapa === 'carregando') return <div className="tela-carregando"><span className="logo">edugram</span></div>
  if (etapa === 'login') return <Login onEntrar={() => carregar('boasvindas')} />
  if (etapa === 'boasvindas') return <BoasVindas conteudo={conteudo} onContinuar={comecarSurpresa} />

  return (
    <div className="app">
      <main className={`app-conteudo ${aba === 'reels' ? 'app-conteudo--reels' : ''}`}>
        {aba === 'inicio' && (
          <Feed conteudo={conteudo} onAbrirStory={setStoryAberto} />
        )}
        {aba === 'reels' && <Reels reels={conteudo.reels} ativo={storyAberto === null} onVerFotos={() => setAba('inicio')} />}
        {aba === 'perfil' && <Perfil conteudo={conteudo} onSair={sair} />}
      </main>
      <NavBar aba={aba} onMudar={setAba} perfil={conteudo.perfil} />
      {storyAberto !== null && (
        <Stories stories={conteudo.stories} inicio={storyAberto} onFechar={() => setStoryAberto(null)} />
      )}
    </div>
  )
}
