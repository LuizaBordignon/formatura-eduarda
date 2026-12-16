import { useRef, useState } from 'react'
import { Heart, MessageCircle, Send, Bookmark } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { useCurtida } from '../curtidas.js'

export default function Post({ post }) {
  const [curtido, setCurtido] = useCurtida(post.id)
  const [salvo, setSalvo] = useState(false)
  const [coracao, setCoracao] = useState(0)
  const ultimoToque = useRef(0)

  function aoTocar() {
    const agora = Date.now()
    if (agora - ultimoToque.current < 300) {
      setCurtido(true)
      setCoracao((n) => n + 1)
    }
    ultimoToque.current = agora
  }

  return (
    <article className="post">
      <header className="post-topo">
        <Avatar nome={post.autor} tamanho={34} anel />
        <div>
          <strong>{post.autor}</strong>
          <span>Formatura 2026</span>
        </div>
      </header>

      <div className="post-midia" onClick={aoTocar}>
        {post.tipo === 'video'
          ? <video src={post.src} controls playsInline preload="metadata" />
          : <img src={post.grande} width={post.largura} height={post.altura} alt={post.legenda || `Foto de ${post.autor}`} loading="lazy" />}
        {coracao > 0 && <Heart key={coracao} className="coracao-pop" size={96} fill="currentColor" aria-hidden="true" />}
      </div>

      <div className="post-acoes">
        <button
          className={`icone-botao ${curtido ? 'curtido' : ''}`}
          onClick={() => setCurtido(!curtido)}
          aria-label={curtido ? 'Descurtir' : 'Curtir'}
          aria-pressed={curtido}
        >
          <Heart size={26} fill={curtido ? 'currentColor' : 'none'} />
        </button>
        <button className="icone-botao" aria-label="Comentar"><MessageCircle size={26} /></button>
        <button className="icone-botao" aria-label="Enviar"><Send size={24} /></button>
        <button
          className="icone-botao post-salvar"
          onClick={() => setSalvo(!salvo)}
          aria-label={salvo ? 'Remover dos salvos' : 'Salvar'}
          aria-pressed={salvo}
        >
          <Bookmark size={26} fill={salvo ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="post-texto">
        <p><strong>Curtido por toda a família</strong></p>
        {post.legenda && <p><strong>{post.autor}</strong> {post.legenda}</p>}
      </div>
    </article>
  )
}
