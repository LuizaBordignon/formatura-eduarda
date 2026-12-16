import { useEffect, useState } from 'react'
import { Grid3x3, Clapperboard, LogOut, X, Play } from 'lucide-react'
import Avatar from './Avatar.jsx'
import Post from './Post.jsx'

export default function Perfil({ conteudo, onSair }) {
  const { perfil, posts, reels } = conteudo
  const [aba, setAba] = useState('posts')
  const [aberto, setAberto] = useState(null)
  const itens = aba === 'posts' ? posts : reels

  useEffect(() => {
    if (!aberto) return
    const fechar = (e) => e.key === 'Escape' && setAberto(null)
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [aberto])

  return (
    <div className="perfil">
      <header className="topo">
        <strong className="perfil-usuario">@{perfil.usuario}</strong>
        <button className="icone-botao" onClick={onSair} aria-label="Sair">
          <LogOut size={22} />
        </button>
      </header>

      <div className="perfil-cabecalho">
        <Avatar src={perfil.avatar} nome={perfil.nome} tamanho={86} anel />
        <ul className="perfil-numeros">
          <li><strong>{posts.length}</strong>publicações</li>
          <li><strong>{reels.length}</strong>recados</li>
          <li><strong>∞</strong>amor</li>
        </ul>
      </div>
      <div className="perfil-bio">
        <strong>{perfil.nome}</strong>
        <p>{perfil.bio}</p>
      </div>

      <div className="perfil-abas" role="tablist">
        <button role="tab" aria-selected={aba === 'posts'} onClick={() => setAba('posts')} aria-label="Fotos">
          <Grid3x3 size={22} />
        </button>
        <button role="tab" aria-selected={aba === 'reels'} onClick={() => setAba('reels')} aria-label="Vídeos">
          <Clapperboard size={22} />
        </button>
      </div>

      <div className={`grade ${aba === 'reels' ? 'grade--reels' : ''}`}>
        {itens.map((item) => (
          <button key={item.id} className="grade-item" onClick={() => setAberto(item)} aria-label={`Abrir ${item.autor}`}>
            {item.tipo === 'video'
              ? <><video src={`${item.src}#t=0.5`} muted preload="metadata" /><Play className="grade-play" size={18} fill="currentColor" /></>
              : <img src={item.media} alt="" loading="lazy" />}
          </button>
        ))}
        {itens.length === 0 && <p className="vazio">Nada por aqui ainda.</p>}
      </div>

      {aberto && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setAberto(null)}>
          <button className="icone-botao icone-botao--claro modal-fechar" aria-label="Fechar">
            <X size={28} />
          </button>
          <div className="modal-caixa" onClick={(e) => e.stopPropagation()}>
            <Post post={aberto} />
          </div>
        </div>
      )}
    </div>
  )
}
