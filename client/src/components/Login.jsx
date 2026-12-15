import { useState } from 'react'
import { Heart } from 'lucide-react'
import { api } from '../api.js'

export default function Login({ onEntrar }) {
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await api.login(usuario, senha)
      onEntrar()
    } catch (err) {
      setErro(err.message)
      setEnviando(false)
    }
  }

  return (
    <div className="login">
      <div className="bolhas" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => <span key={i} style={{ '--i': i }} />)}
      </div>
      <form className="login-card" onSubmit={entrar} noValidate>
        <h1 className="logo logo--grande">edugram</h1>
        <p className="login-sub">Um lugar feito com amor só pra você</p>

        <label className="campo">
          <span className="campo-rotulo">Usuário</span>
          <input
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            placeholder="seu usuário"
          />
        </label>
        <label className="campo">
          <span className="campo-rotulo">Senha</span>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
            placeholder="a senha secreta"
            aria-invalid={!!erro}
            aria-describedby={erro ? 'login-erro' : undefined}
          />
        </label>
        {erro && <p id="login-erro" className="login-erro" role="alert">{erro}</p>}

        <button className="botao" disabled={enviando || !usuario || !senha}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <p className="login-dica">
          <Heart size={14} fill="currentColor" aria-hidden="true" /> Pode digitar qualquer coisa, é tudo seu
        </p>
      </form>
    </div>
  )
}
