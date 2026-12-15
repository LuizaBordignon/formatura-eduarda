export default function Avatar({ src, nome = '', tamanho = 32, anel = false }) {
  const inicial = nome.trim().charAt(0).toUpperCase() || '♥'
  return (
    <span className={`avatar ${anel ? 'avatar--anel' : ''}`} style={{ '--tam': `${tamanho}px` }}>
      {src ? <img src={src} alt="" /> : <span className="avatar-inicial" aria-hidden="true">{inicial}</span>}
    </span>
  )
}
