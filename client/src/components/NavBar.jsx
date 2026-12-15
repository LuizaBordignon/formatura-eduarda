import { House, Clapperboard } from 'lucide-react'
import Avatar from './Avatar.jsx'

export default function NavBar({ aba, onMudar, perfil }) {
  const item = (id, rotulo, icone) => (
    <button
      className={`nav-item ${aba === id ? 'ativo' : ''}`}
      onClick={() => onMudar(id)}
      aria-label={rotulo}
      aria-current={aba === id ? 'page' : undefined}
    >
      {icone}
    </button>
  )

  return (
    <nav className={`nav ${aba === 'reels' ? 'nav--escuro' : ''}`}>
      {item('inicio', 'Início', <House size={26} strokeWidth={aba === 'inicio' ? 2.6 : 2} />)}
      {item('reels', 'Reels', <Clapperboard size={26} strokeWidth={aba === 'reels' ? 2.6 : 2} />)}
      {item('perfil', 'Perfil', <Avatar src={perfil.avatar} nome={perfil.nome} tamanho={28} />)}
    </nav>
  )
}
