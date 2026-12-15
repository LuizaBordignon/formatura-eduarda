async function pedir(url, opcoes = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...opcoes,
  })
  const dados = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(dados.erro || 'Algo deu errado.'), { status: res.status })
  return dados
}

export const api = {
  eu: () => pedir('/api/me'),
  login: (usuario, senha) => pedir('/api/login', { method: 'POST', body: JSON.stringify({ usuario, senha }) }),
  sair: () => pedir('/api/logout', { method: 'POST' }),
  conteudo: () => pedir('/api/conteudo'),
}
