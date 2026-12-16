import { useEffect, useRef, useState } from 'react'
import { Heart, Volume2, VolumeX, Play, Images, Clapperboard, ChevronsDown } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { useCurtida } from '../curtidas.js'

function Reel({ reel, tocando, mudo, setMudo }) {
  const videoRef = useRef(null)
  const [pausado, setPausado] = useState(false)
  const [curtido, setCurtido] = useCurtida(reel.id)
  const [coracao, setCoracao] = useState(0)
  const ultimoToque = useRef(0)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (tocando && !pausado) {
      v.play().catch(() => {
        // navegador bloqueou som automático: toca mudo e mostra o botão de som
        setMudo(true)
        v.muted = true
        v.play().catch(() => {})
      })
    } else {
      v.pause()
    }
  }, [tocando, pausado])

  useEffect(() => { if (!tocando) setPausado(false) }, [tocando])

  function aoTocar() {
    const agora = Date.now()
    if (agora - ultimoToque.current < 300) {
      setCurtido(true)
      setCoracao((n) => n + 1)
      clearTimeout(ultimoToque.timer)
    } else {
      ultimoToque.timer = setTimeout(() => setPausado((p) => !p), 300)
    }
    ultimoToque.current = agora
  }

  return (
    <section className="reel">
      <video
        ref={videoRef}
        src={reel.src}
        loop
        playsInline
        muted={mudo}
        preload="metadata"
        onClick={aoTocar}
      />
      {pausado && <span className="reel-pausa" aria-hidden="true"><Play size={56} fill="currentColor" /></span>}
      {coracao > 0 && <Heart key={coracao} className="coracao-pop" size={110} fill="currentColor" aria-hidden="true" />}

      <div className="reel-acoes">
        <button
          className={`icone-botao icone-botao--claro ${curtido ? 'curtido' : ''}`}
          onClick={() => setCurtido(!curtido)}
          aria-label={curtido ? 'Descurtir' : 'Curtir'}
          aria-pressed={curtido}
        >
          <Heart size={30} fill={curtido ? 'currentColor' : 'none'} />
        </button>
        <button className="icone-botao icone-botao--claro" onClick={() => setMudo(!mudo)} aria-label={mudo ? 'Ativar som' : 'Desativar som'}>
          {mudo ? <VolumeX size={28} /> : <Volume2 size={28} />}
        </button>
      </div>

      <div className="reel-info">
        <div className="reel-autor">
          <Avatar nome={reel.autor} tamanho={34} />
          <strong>{reel.autor}</strong>
        </div>
        {reel.legenda && <p>{reel.legenda}</p>}
      </div>
    </section>
  )
}

export default function Reels({ reels, ativo, onVerFotos }) {
  const [atual, setAtual] = useState(0)
  const [mudo, setMudo] = useState(false)
  const [rolou, setRolou] = useState(false)
  const listaRef = useRef(null)

  useEffect(() => { if (atual > 0) setRolou(true) }, [atual])

  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.isIntersecting && setAtual(Number(e.target.dataset.indice))),
      { root: listaRef.current, threshold: 0.6 },
    )
    listaRef.current.querySelectorAll('[data-indice]').forEach((el) => observador.observe(el))
    return () => observador.disconnect()
  }, [reels])

  return (
    <div className="reels" ref={listaRef}>
      <h1 className="reels-titulo">Reels da família</h1>
      {reels.length === 0 && (
        <div className="reel reel--vazio">
          <Clapperboard size={48} aria-hidden="true" />
          <p>Os vídeos da família ainda estão a caminho.</p>
          <small>Coloque os arquivos na pasta <code>media/reels</code>.</small>
        </div>
      )}
      {reels.map((reel, i) => (
        <div key={reel.id} data-indice={i} className="reel-slot">
          <Reel reel={reel} tocando={ativo && atual === i} mudo={mudo} setMudo={setMudo} />
          {i === 0 && !rolou && (
            <div className="reels-dica" aria-hidden="true">
              <span>Arraste para ver mais</span>
              <ChevronsDown size={20} />
            </div>
          )}
        </div>
      ))}
      <div className="reel reel--fim" data-indice={reels.length}>
        <Heart size={44} fill="currentColor" aria-hidden="true" />
        <p>Todo mundo aqui ama muito você.</p>
        <button className="botao" onClick={onVerFotos}>
          <Images size={18} aria-hidden="true" /> Ver mais fotos
        </button>
      </div>
    </div>
  )
}
