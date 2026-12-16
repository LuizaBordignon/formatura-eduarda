// Baixa as fotos antes de aparecerem, para já estarem prontas na hora.
export function precarregar(urls) {
  for (const url of urls) new Image().src = url
}
