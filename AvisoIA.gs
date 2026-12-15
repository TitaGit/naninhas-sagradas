// Arquivo separado no Apps Script: escreve o texto do aviso com IA.
// Usa as mesmas propriedades do gerador de desenho (CF_ACCOUNT_ID e CF_TOKEN, ou GEMINI_KEY).
// Depois de criar o arquivo, adicione no doPost, logo abaixo da checagem do código:
//   if (body.action === 'gerarAviso') return resposta(gerarAviso(body));

function gerarAviso(body) {
  const titulo = String(body.titulo || '').trim().slice(0, 60);
  const pedido = String(body.pedido || '').trim().slice(0, 100);
  if (!pedido) return { ok: false, erro: 'Conte em uma frase o que você quer avisar.' };

  const instrucao = [
    'Você escreve bilhetes curtos da Evangelização Infantil de uma paróquia católica para os pais das crianças.',
    'Escreva em português do Brasil, com tom acolhedor e simples, de 2 a 4 frases e no máximo 300 caracteres.',
    'Comece com "Queridas famílias,".',
    'Use somente as informações recebidas. Nunca invente data, horário, local ou motivo.',
    'Não repita o título, não assine e não use emoji, aspas ou markdown.',
    'Responda só com o texto do aviso.'
  ].join(' ');
  const dados = 'Título: ' + (titulo || '(sem título)') + '\nO que avisar: ' + pedido;
  const pr = PropertiesService.getScriptProperties();
  const conta = pr.getProperty('CF_ACCOUNT_ID'), token = pr.getProperty('CF_TOKEN'), chave = pr.getProperty('GEMINI_KEY');
  let texto = '';
  try {
    if (conta && token) {
      const r = UrlFetchApp.fetch('https://api.cloudflare.com/client/v4/accounts/' + conta + '/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({ messages: [{ role: 'system', content: instrucao }, { role: 'user', content: dados }], max_tokens: 250, temperature: 0.7 })
      });
      if (r.getResponseCode() !== 200) return { ok: false, erro: 'Cloudflare (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 300) };
      texto = (JSON.parse(r.getContentText()).result || {}).response || '';
    } else if (chave) {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': chave },
        payload: JSON.stringify({ systemInstruction: { parts: [{ text: instrucao }] }, contents: [{ parts: [{ text: dados }] }] })
      });
      if (r.getResponseCode() !== 200) return { ok: false, erro: 'Gemini (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 300) };
      const c = (JSON.parse(r.getContentText()).candidates || [])[0];
      texto = c && c.content ? (c.content.parts || []).map(p => p.text || '').join('') : '';
    } else {
      return { ok: false, erro: 'A IA ainda não foi configurada.' };
    }
  } catch (e) {
    return { ok: false, erro: String(e) };
  }
  texto = String(texto).replace(/^["“\s]+|["”\s]+$/g, '').slice(0, 500);
  return texto ? { ok: true, texto: texto } : { ok: false, erro: 'A IA respondeu vazio.' };
}
