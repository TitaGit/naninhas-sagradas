// ============================================================
// NANINHAS SAGRADAS - Apps Script (back-end)
// Cole este código no Apps Script da planilha e crie uma nova versão
// da implantação (Implantar > Gerenciar implantações > Editar > Nova versão).
//
// ANTES DE USAR: defina o código de acesso da equipe em
// Configurações do projeto > Propriedades do script > Adicionar propriedade
//   Propriedade: CODIGO
//   Valor: o código que a equipe vai digitar na primeira vez que abrir o app
// ============================================================

function doGet() {
  // Não devolve dado nenhum por GET. Serve só para testar se a implantação está de pé.
  return resposta({ ok: true, app: 'Naninhas Sagradas' });
}

function doPost(e) {
  let result;
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');

    const codigo = PropertiesService.getScriptProperties().getProperty('CODIGO');
    if (!codigo || normalizar(body.token) !== normalizar(codigo)) throw new Error('Não autorizado');

    if (body.action === 'logErro') return resposta(registrarErro(body.data));

    // Atividades: só leitura (e o cache do texto do Evangelho), fora da trava dos empréstimos.
    if (body.action === 'getAtividade') return resposta(getAtividade(body));
    if (body.action === 'gerarDesenho') return resposta(gerarDesenho(body));

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      result = executar(body);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    result = { error: err.message };
  }
  return resposta(result);
}

// Ignora maiúsculas, acentos e espaços, porque o teclado do celular costuma pôr a primeira letra em maiúscula.
function normalizar(v) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').toLowerCase();
}

function executar(body) {
  switch (body.action) {
    case 'getRegistros':    return getRegistros();
    case 'getNaninhas':     return getNaninhas();
    case 'addRegistro':     return addRegistro(body.data);
    case 'devolverNaninha': return devolverNaninha(body.id, body.dataEntrada, body.localEntrada);
    case 'addNaninha':      return addNaninha(body.data);
    case 'deleteNaninha':   return deleteNaninha(body.id);
    case 'updateRegistro':  return updateRegistro(body.id, body.data);
    case 'updateNaninha':   return updateNaninha(body.id, body.data);
    default: throw new Error('Ação não reconhecida: ' + body.action);
  }
}

function resposta(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function aba(nome) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sheet) throw new Error('Aba não encontrada: ' + nome);
  return sheet;
}

// Datas voltam como texto yyyy-MM-dd no fuso do script, para o app não depender de fuso.
function valor(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (v === 'TRUE') return true;
  if (v === 'FALSE') return false;
  return v;
}

// A planilha antiga tem o cabeçalho "naniaId"; o app usa "naninaId".
function chave(h) {
  return h === 'naniaId' ? 'naninaId' : h;
}

function lerAba(nome) {
  const data = aba(nome).getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data[0].map(chave);
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = valor(row[i]));
    return obj;
  });
}

function getRegistros() { return lerAba('registros'); }
function getNaninhas()  { return lerAba('naninhas'); }

function addRegistro(data) {
  if (!data || !data.id || !data.crianca) throw new Error('Registro incompleto');
  const sheet = aba('registros');
  garantirColunasLocal(sheet);
  checarLocal(data.localSaida);
  sheet.appendRow([
    data.id, data.crianca, data.responsavel, data.telefone,
    data.naninaId, data.naniaNome, data.naniaEmoji, data.oracao,
    data.dataSaida, data.dadoOracao === true, false, '',
    data.localSaida || '', ''
  ]);
  return { ok: true };
}

function devolverNaninha(id, dataEntrada, localEntrada) {
  const sheet = aba('registros');
  garantirColunasLocal(sheet);
  checarLocal(localEntrada);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.getRange(i + 1, 11).setValue(true);        // coluna K: devolvida
      sheet.getRange(i + 1, 12).setValue(dataEntrada); // coluna L: dataEntrada
      sheet.getRange(i + 1, 14).setValue(localEntrada || ''); // coluna N: localEntrada
      return { ok: true };
    }
  }
  throw new Error('Registro não encontrado');
}

function addNaninha(data) {
  if (!data || !data.id || !data.nome) throw new Error('Naninha incompleta');
  const sheet = aba('naninhas');
  garantirColunaFoto(sheet);
  checarFoto(data.foto);
  sheet.appendRow([data.id, data.nome, data.emoji, data.oracao, data.foto || '']);
  return { ok: true };
}

function deleteNaninha(id) {
  const sheet = aba('naninhas');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.deleteRow(i + 1);
      return { ok: true };
    }
  }
  throw new Error('Naninha não encontrada');
}

// Edita um empréstimo (colunas B a N). A coluna A (id) nunca muda.
function updateRegistro(id, data) {
  if (!data || !data.crianca) throw new Error('Registro incompleto');
  const sheet = aba('registros');
  garantirColunasLocal(sheet);
  checarLocal(data.localSaida);
  checarLocal(data.localEntrada);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id)) {
      const devolvida = data.devolvida === true;
      sheet.getRange(i + 1, 2, 1, 13).setValues([[
        data.crianca, data.responsavel, data.telefone,
        data.naninaId, data.naniaNome, data.naniaEmoji, data.oracao,
        data.dataSaida, data.dadoOracao === true,
        devolvida, devolvida ? (data.dataEntrada || '') : '',
        data.localSaida || '', devolvida ? (data.localEntrada || '') : ''
      ]]);
      return { ok: true };
    }
  }
  throw new Error('Registro não encontrado');
}

// Edita nome, emoji e oração de uma naninha. Empréstimos antigos mantêm a cópia do que foi enviado.
function updateNaninha(id, data) {
  if (!data || !data.nome) throw new Error('Naninha incompleta');
  const sheet = aba('naninhas');
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id)) {
      garantirColunaFoto(sheet);
      checarFoto(data.foto);
      const foto = data.foto === undefined ? (rows[i][4] || '') : data.foto;
      sheet.getRange(i + 1, 2, 1, 4).setValues([[data.nome, data.emoji, data.oracao, foto]]);
      return { ok: true };
    }
  }
  throw new Error('Naninha não encontrada');
}

// A foto da naninha fica na coluna E da aba naninhas (miniatura em texto). O cabeçalho é criado sozinho.
function garantirColunaFoto(sheet) {
  if (sheet.getRange(1, 5).getValue() !== 'foto') sheet.getRange(1, 5).setValue('foto');
}
// Uma célula do Sheets aceita até 50.000 caracteres.
function checarFoto(f) {
  if (f && String(f).length > 45000) throw new Error('Foto muito grande');
}

// Onde aconteceu o empréstimo e a devolução: colunas M (localSaida) e N (localEntrada). Os cabeçalhos são criados sozinhos.
function garantirColunasLocal(sheet) {
  if (sheet.getRange(1, 13).getValue() !== 'localSaida') sheet.getRange(1, 13).setValue('localSaida');
  if (sheet.getRange(1, 14).getValue() !== 'localEntrada') sheet.getRange(1, 14).setValue('localEntrada');
}
function checarLocal(l) {
  if (l && ['Paróquia', 'Capela'].indexOf(l) < 0) throw new Error('Local inválido');
}

// ============================================================
// ATIVIDADES DA EVANGELIZAÇÃO INFANTIL
// O conteúdo de cada domingo é preparado pelo Claude (tarefa agendada da Talita)
// e gravado na aba "atividades": coluna A = data (aaaa-mm-dd), B = quando foi
// gerado, C = conteúdo em JSON. O texto do Evangelho é buscado aqui, na fonte
// de liturgia diária, e guardado na coluna D para não depender dela depois.
// ============================================================

const FONTE_LITURGIA = 'https://liturgia.up.railway.app/v2/';

function getAtividade(body) {
  const data = String(body.data || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Data inválida');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('atividades');
  if (!sh) return { ok: false, semAtividade: true };
  const rows = sh.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(valor(rows[i][0])) !== data) continue;
    let a;
    try { a = JSON.parse(rows[i][2]); } catch (e) { throw new Error('A atividade deste domingo está com defeito na planilha. Avise a Talita.'); }
    let texto = String(rows[i][3] || '');
    if (!texto) {
      texto = buscarTextoEvangelho(data);
      if (texto) sh.getRange(i + 1, 4).setValue(texto);
    }
    if (!texto) return { ok: false, semTexto: true };
    a.versiculos = separarVersiculos(texto);
    return { ok: true, atividade: a, desenhosRestantes: desenhosRestantes(data) };
  }
  return { ok: false, semAtividade: true };
}

function buscarTextoEvangelho(data) {
  const p = data.split('-');
  try {
    const r = UrlFetchApp.fetch(FONTE_LITURGIA + '?dia=' + Number(p[2]) + '&mes=' + Number(p[1]) + '&ano=' + p[0], { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return '';
    const j = JSON.parse(r.getContentText());
    let e = j.leituras && j.leituras.evangelho;
    if (Array.isArray(e)) e = e[0];
    return e && e.texto ? String(e.texto) : '';
  } catch (err) {
    return '';
  }
}

// A fonte traz o número colado no começo de cada versículo ("6Surgiu um homem...").
// Um número só conta como versículo se vier grudado no texto e for maior que o anterior
// (ou bem menor, quando o Evangelho passa para o capítulo seguinte).
function separarVersiculos(texto) {
  const re = /(^|[\s“”"'‘’(—–-])(\d{1,3})(?=[A-Za-zÀ-ÿ“”"'‘’(«])/g;
  const marcas = [];
  let m, ultimo = 0;
  while ((m = re.exec(texto)) !== null) {
    const n = Number(m[2]);
    if (n > ultimo || (ultimo > 5 && n <= 3)) {
      marcas.push({ n: n, ini: m.index + m[1].length, txt: m.index + m[1].length + m[2].length });
      ultimo = n;
    }
  }
  if (!marcas.length) return [{ n: 1, t: texto.trim() }];
  return marcas.map((k, i) => ({ n: k.n, t: texto.slice(k.txt, i + 1 < marcas.length ? marcas[i + 1].ini : texto.length).replace(/\s+/g, ' ').trim() }));
}

// ---------- Desenho para pintar (Gemini) ----------
// Chave guardada em Configurações do projeto > Propriedades do script > GEMINI_KEY
const MODELOS_IMAGEM = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image', 'gemini-3.1-flash-lite-image'];
const ESTILO_DESENHO = 'Black and white coloring book page for children aged 4 to 9. Pure black outlines only on a pure white background. ' +
  'No color at all, no gray, no shading, no hatching, no filled areas, no text, no letters, no numbers. ' +
  'Thick, clean, continuous lines. Large simple shapes that are easy to color with crayons. Cheerful cartoon children\'s book style. ';

// Limites do gerador de desenho (por domingo): 3 desenhos prontos e, no máximo, 8 tentativas contando as que falharam.
const LIMITE_DESENHOS = 3;
const LIMITE_TENTATIVAS = 8;

function lerContagem(data) {
  const j = PropertiesService.getScriptProperties().getProperty('desenhos_' + data);
  try { const c = JSON.parse(j || '{}'); return { ok: Number(c.ok) || 0, tent: Number(c.tent) || 0 }; } catch (e) { return { ok: 0, tent: 0 }; }
}
function somarContagem(data, campo) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const c = lerContagem(data); c[campo] = c[campo] + 1;
    PropertiesService.getScriptProperties().setProperty('desenhos_' + data, JSON.stringify(c));
    return c;
  } finally { lock.releaseLock(); }
}
function desenhosRestantes(data) {
  const c = lerContagem(data);
  if (c.tent >= LIMITE_TENTATIVAS) return 0;
  return Math.max(0, LIMITE_DESENHOS - c.ok);
}
// Para liberar de novo os desenhos de todas as atividades (rode no editor se a equipe esgotar o limite)
function reiniciarLimiteDesenhos() {
  const pr = PropertiesService.getScriptProperties(), todas = pr.getKeys();
  let n = 0;
  todas.forEach(k => { if (k.indexOf('desenhos_') === 0) { pr.deleteProperty(k); n++; } });
  console.log('Limites reiniciados: ' + n);
}

function gerarDesenho(body) {
  const data = String(body.data || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Data inválida');
  if (desenhosRestantes(data) <= 0) return { ok: false, limite: true, restantes: 0, erro: 'Limite de desenhos desta atividade atingido.' };
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('atividades');
  if (!sh) return { ok: false, erro: 'Atividade não encontrada.' };
  const rows = sh.getDataRange().getValues();
  let ativ = null;
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(valor(rows[i][0])) !== data) continue;
    try { ativ = JSON.parse(rows[i][2]); } catch (e) {}
    if (ativ && !ativ.promptDesenhoEN) ativ.promptDesenhoEN = String(rows[i][4] || '');   // coluna E: pedido em inglês
    break;
  }
  if (!ativ || !(ativ.promptDesenhoEN || ativ.promptDesenho)) return { ok: false, erro: 'Esta atividade não tem pedido de desenho.' };
  somarContagem(data, 'tent');
  // Tenta o pedido em inglês (o gerador entende melhor e recusa menos) e, se recusar, o original suavizado e traduzido.
  const pedidos = [];
  if (ativ.promptDesenhoEN) pedidos.push(ESTILO_DESENHO + ativ.promptDesenhoEN);
  if (ativ.promptDesenho) {
    const suave = suavizarPedido(ativ.promptDesenho);
    try { pedidos.push(ESTILO_DESENHO + LanguageApp.translate(suave, 'pt', 'en')); } catch (e) {}
    pedidos.push(ESTILO_DESENHO + suave);
  }
  let ultimo = { ok: false, erro: 'Sem resposta.' };
  for (let i = 0; i < pedidos.length; i++) {
    ultimo = pedirImagem(pedidos[i]);
    if (ultimo.ok) { somarContagem(data, 'ok'); ultimo.restantes = desenhosRestantes(data); return ultimo; }
    if (!/NSFW|8007/i.test(String(ultimo.erro))) break;
  }
  ultimo.restantes = desenhosRestantes(data);
  return ultimo;
}

// Troca termos que o filtro do gerador costuma confundir (pele, nu, sangue...) por equivalentes neutros.
function suavizarPedido(t) {
  return String(t)
    .replace(/pele de camelo/gi, 'tecido marrom de camelo').replace(/\bpele\b/gi, 'tecido')
    .replace(/bra[çc]os abertos/gi, 'mãos para o alto').replace(/\bcorpo\b/gi, 'figura')
    .replace(/batiz\w+/gi, 'abençoando com água');
}

// Provedor de imagem: Cloudflare (gratuito, propriedades CF_ACCOUNT_ID e CF_TOKEN) ou, se não houver, Gemini (GEMINI_KEY)
function pedirImagem(texto) {
  const pr = PropertiesService.getScriptProperties();
  if (pr.getProperty('CF_ACCOUNT_ID') && pr.getProperty('CF_TOKEN')) return pedirImagemACloudflare(pr.getProperty('CF_ACCOUNT_ID'), pr.getProperty('CF_TOKEN'), texto);
  if (pr.getProperty('GEMINI_KEY')) return pedirImagemAoGemini(pr.getProperty('GEMINI_KEY'), texto);
  return { ok: false, erro: 'O gerador de desenho ainda não foi configurado.' };
}

function pedirImagemACloudflare(conta, token, texto) {
  try {
    const r = UrlFetchApp.fetch('https://api.cloudflare.com/client/v4/accounts/' + conta + '/ai/run/@cf/black-forest-labs/flux-1-schnell', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ prompt: texto, steps: 6 })
    });
    const cod = r.getResponseCode(), corpo = r.getContentText();
    if (cod !== 200) return { ok: false, erro: 'Cloudflare (' + cod + '): ' + corpo.slice(0, 300) };
    const j = JSON.parse(corpo);
    const img = j.result && j.result.image;
    if (!img) return { ok: false, erro: 'Cloudflare respondeu sem imagem: ' + corpo.slice(0, 200) };
    return { ok: true, mime: 'image/jpeg', base64: img, modelo: 'cloudflare-flux-1-schnell' };
  } catch (e) { return { ok: false, erro: 'Cloudflare: ' + e }; }
}

function pedirImagemAoGemini(chave, texto) {
  let ultimoErro = '';
  for (let m = 0; m < MODELOS_IMAGEM.length; m++) {
    const modelo = MODELOS_IMAGEM[m];
    try {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': chave },
        payload: JSON.stringify({ contents: [{ parts: [{ text: texto }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } })
      });
      const cod = r.getResponseCode();
      const corpo = r.getContentText();
      if (cod !== 200) { ultimoErro += ' | ' + modelo + ' (' + cod + '): ' + corpo.slice(0, 160); continue; }
      const j = JSON.parse(corpo);
      const partes = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      for (let k = 0; k < partes.length; k++) {
        const d = partes[k].inlineData || partes[k].inline_data;
        if (d && d.data) return { ok: true, mime: d.mimeType || d.mime_type || 'image/png', base64: d.data, modelo: modelo };
      }
      ultimoErro = modelo + ': respondeu sem imagem';
    } catch (e) { ultimoErro = modelo + ': ' + e; }
  }
  return { ok: false, erro: ultimoErro };
}

// Teste manual no editor: escolha testarDesenho e clique em Executar. Veja o resultado em Registro de execução.
function testarDesenho() {
  const r = pedirImagem(ESTILO_DESENHO + 'Um cordeirinho sorrindo com uma cruz pequena ao lado.');
  console.log(r.ok ? 'OK com ' + r.modelo + ' (' + r.base64.length + ' caracteres de imagem)' : 'ERRO: ' + r.erro);
}
