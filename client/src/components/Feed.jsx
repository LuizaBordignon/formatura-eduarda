import { Heart } from 'lucide-react'
import Post from './Post.jsx'

export default function Feed({ conteudo, onAbrirStory }) {
  const { stories, posts } = conteudo
  return (
    <div className="feed">
      <header className="topo">
        <span className="logo">edugram</span>
        <Heart size={24} aria-hidden="true" className="topo-icone" />
      </header>

      {stories.length > 0 && (
        <nav className="stories-barra-lista" aria-label="Stories">
          {stories.map((s, i) => (
            <button key={s.id} className="story-bolinha" onClick={() => onAbrirStory(i)}>
              <span className="avatar avatar--anel" style={{ '--tam': '64px' }}>
                {s.tipo === 'video'
                  ? <video src={`${s.src}#t=0.5`} muted preload="metadata" />
                  : <img src={s.pequena} alt="" />}
              </span>
              <span className="story-nome">{s.autor}</span>
            </button>
          ))}
        </nav>
      )}

      {posts.length === 0 && <p className="vazio">As fotos ainda estão chegando. Coloque-as na pasta <code>media/posts</code>.</p>}
      {posts.map((post) => <Post key={post.id} post={post} />)}
    </div>
  )
}
