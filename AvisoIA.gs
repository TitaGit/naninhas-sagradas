// Arquivo separado no Apps Script: escreve o texto do aviso com IA.
// Usa as mesmas propriedades do gerador de desenho (CF_ACCOUNT_ID e CF_TOKEN, ou GEMINI_KEY).
// Depois de criar o arquivo, adicione no doPost, logo abaixo da checagem do código:
//   if (body.action === 'gerarAviso') return resposta(gerarAviso(body));

function gerarAviso(body) {
  const titulo = String(body.titulo || '').trim().slice(0, 60);
  const pedido = String(body.pedido || '').trim().slice(0, 300);
  if (!pedido) return { ok: false, erro: 'Conte em uma frase o que você quer avisar.' };

  const instrucao = [
    'Você é redator da Evangelização Infantil de uma paróquia católica e escreve bilhetes impressos para as famílias das crianças.',
    'O texto que você recebe é um rascunho bruto de quem está avisando. Reescreva do zero como um bilhete pronto, com frases suas. Nunca devolva o rascunho copiado ou só com uma saudação na frente.',
    'Tom doce, próximo e delicado, com um toque de fé quando combinar com o assunto. Simples de ler, sem exagero.',
    'Português do Brasil com gramática e pontuação corretas. Não repita palavras ou ideias (se abrir com "famílias", não diga "famílias" de novo). Não use gerúndio nem gerundismo. Não comece com "Quero avisar" ou "Gostaríamos de informar".',
    'Mantenha todas as informações do rascunho e nunca invente data, horário, local ou motivo. Escreva datas por extenso quando ficar mais natural, por exemplo "20 de dezembro", sem mudar o dia.',
    'De 2 a 4 frases, no máximo 350 caracteres. Comece com "Queridas famílias,". Não repita o título, não assine, não use emoji, aspas ou markdown.',
    'Exemplo. Rascunho: "quero avisar que dia 12/10 tem festa das crianças às 9h na capela, levar um prato de doce". Bilhete: "Queridas famílias, no dia 12 de outubro, às 9h, a capela vai se encher de alegria com a nossa festa das crianças! Para deixar a mesa ainda mais gostosa, tragam um prato de doce para partilhar. Esperamos vocês com muito carinho."',
    'O exemplo mostra só o estilo: não use nenhuma informação dele.',
    'Responda só com o bilhete.'
  ].join('\n');
  const anteriores = (Array.isArray(body.anteriores) ? body.anteriores : []).slice(-4).map(t => String(t).slice(0, 500));
  let dados = 'Título: ' + (titulo || '(sem título)') + '\nO que avisar: ' + pedido;
  if (anteriores.length) dados += '\n\nEstas versões já foram mostradas e a pessoa pediu outra:\n- ' + anteriores.join('\n- ') + '\nEscreva um bilhete claramente diferente delas: outra abertura depois de "Queridas famílias,", outra ordem das informações e outro fechamento. Mantenha as mesmas datas e informações.';
  const pr = PropertiesService.getScriptProperties();
  const conta = pr.getProperty('CF_ACCOUNT_ID'), token = pr.getProperty('CF_TOKEN'), chave = pr.getProperty('GEMINI_KEY');
  let texto = '';
  try {
    if (conta && token) {
      const r = UrlFetchApp.fetch('https://api.cloudflare.com/client/v4/accounts/' + conta + '/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({ messages: [{ role: 'system', content: instrucao }, { role: 'user', content: dados }], max_tokens: 250, temperature: anteriores.length ? 0.95 : 0.7 })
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
