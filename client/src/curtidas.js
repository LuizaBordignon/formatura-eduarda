import { useState } from 'react'

// curtidas ficam salvas só neste navegador
function ler() {
  try { return JSON.parse(localStorage.getItem('curtidas') || '{}') } catch { return {} }
}

export function useCurtida(id) {
  const [curtido, setCurtido] = useState(() => !!ler()[id])
  function definir(valor) {
    setCurtido(valor)
    try {
      const todas = ler()
      if (valor) todas[id] = true
      else delete todas[id]
      localStorage.setItem('curtidas', JSON.stringify(todas))
    } catch { /* sem armazenamento, tudo bem */ }
  }
  return [curtido, definir]
}
