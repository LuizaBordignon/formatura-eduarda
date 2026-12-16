import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { precarregar } from '../precarregar.js'

const DURACAO_FOTO = 5000

export default function Stories({ stories, inicio = 0, onFechar }) {
  const [indice, setIndice] = useState(inicio)
  const [progresso, setProgresso] = useState(0)
  const [pausado, setPausado] = useState(false)
  const progressoRef = useRef(0)
  const toqueRef = useRef(0)
  const videoRef = useRef(null)
  const story = stories[indice]

  const proximo = () => (indice < stories.length - 1 ? setIndice(indice + 1) : onFechar())
  const anterior = () => setIndice(Math.max(0, indice - 1))

  useEffect(() => {
    progressoRef.current = 0
    setProgresso(0)
    const seguinte = stories[indice + 1]
    if (seguinte?.tipo === 'imagem') precarregar([seguinte.grande])
  }, [indice])

  // fotos avançam sozinhas; vídeos avançam quando terminam
  useEffect(() => {
    if (story.tipo === 'video' || pausado) return
    let ultimo = performance.now()
    let id
    const tick = (agora) => {
      progressoRef.current += (agora - ultimo) / DURACAO_FOTO
      ultimo = agora
      if (progressoRef.current >= 1) return proximo()
      setProgresso(progressoRef.current)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [indice, pausado, story.tipo])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (pausado) v.pause()
    else v.play().catch(() => { v.muted = true; v.play().catch(() => {}) })
  }, [pausado, indice])

  useEffect(() => {
    const teclas = (e) => {
      if (e.key === 'Escape') onFechar()
      if (e.key === 'ArrowRight') proximo()
      if (e.key === 'ArrowLeft') anterior()
    }
    window.addEventListener('keydown', teclas)
    return () => window.removeEventListener('keydown', teclas)
  })

  // toque rápido navega; segurar pausa
  function aoPressionar() {
    toqueRef.current = Date.now()
    setPausado(true)
  }
  function aoSoltar(e) {
    setPausado(false)
    if (Date.now() - toqueRef.current > 250) return
    const { left, width } = e.currentTarget.getBoundingClientRect()
    if (e.clientX - left < width / 3) anterior()
    else proximo()
  }

  return (
    <div className="stories" role="dialog" aria-modal="true" aria-label={`Story de ${story.autor}`}>
      <div className="stories-palco">
        <div className="stories-barras">
          {stories.map((s, i) => (
            <span key={s.id} className="stories-barra">
              <span style={{ transform: `scaleX(${i < indice ? 1 : i === indice ? progresso : 0})` }} />
            </span>
          ))}
        </div>

        <header className="stories-topo">
          <Avatar nome={story.autor} tamanho={32} />
          <strong>{story.autor}</strong>
          <button className="icone-botao icone-botao--claro" onClick={() => onFechar()} aria-label="Fechar stories">
            <X size={26} />
          </button>
        </header>

        <div
          className="stories-midia"
          onPointerDown={aoPressionar}
          onPointerUp={aoSoltar}
          onPointerLeave={() => setPausado(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {story.tipo === 'video' ? (
            <video
              key={story.id}
              ref={videoRef}
              src={story.src}
              playsInline
              autoPlay
              onTimeUpdate={(e) => e.target.duration && setProgresso(e.target.currentTime / e.target.duration)}
              onEnded={proximo}
            />
          ) : (
            <>
              <img key={`${story.id}-fundo`} className="stories-fundo" src={story.pequena} alt="" draggable="false" />
              <img key={story.id} src={story.grande} alt={story.legenda || `Foto enviada por ${story.autor}`} draggable="false" />
            </>
          )}
        </div>

        {story.legenda && <p className="stories-legenda">{story.legenda}</p>}
      </div>
    </div>
  )
}
