import { useEffect } from 'react'
import { GraduationCap, Sparkles } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { precarregar } from '../precarregar.js'

const CORES = ['#f9a8d4', '#fbcfe8', '#c4b5fd', '#fde68a', '#a7f3d0', '#fdba74']

export default function BoasVindas({ conteudo, onContinuar }) {
  const { perfil, boasVindas, stories } = conteudo

  // enquanto ela lê os parabéns, já baixa os primeiros stories e as bolinhas do feed
  useEffect(() => {
    const fotos = stories.filter((s) => s.tipo === 'imagem')
    precarregar([...fotos.slice(0, 3).map((s) => s.grande), ...fotos.map((s) => s.pequena)])
  }, [stories])

  return (
    <div className="boasvindas">
      <div className="confete" aria-hidden="true">
        {Array.from({ length: 40 }, (_, i) => (
          <span
            key={i}
            style={{
              '--x': `${(i * 37) % 100}%`,
              '--atraso': `${(i % 10) * 0.35}s`,
              '--dur': `${4 + (i % 5)}s`,
              '--cor': CORES[i % CORES.length],
              '--giro': `${(i % 2 ? 1 : -1) * 540}deg`,
            }}
          />
        ))}
      </div>

      <div className="boasvindas-card">
        <div className="boasvindas-avatar">
          <Avatar src={perfil.avatar} nome={perfil.nome} tamanho={112} anel />
          <span className="boasvindas-chapeu"><GraduationCap size={26} aria-hidden="true" /></span>
        </div>
        <p className="boasvindas-pre">Parabéns pela formatura,</p>
        <h1 className="boasvindas-nome">{perfil.nome}!</h1>
        <p className="boasvindas-texto">{boasVindas}</p>
        <button className="botao botao--grande" onClick={onContinuar} autoFocus>
          <Sparkles size={18} aria-hidden="true" /> Ver minhas surpresas
        </button>
      </div>
    </div>
  )
}
