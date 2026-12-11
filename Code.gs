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

    // Atividades: a chamada ao Claude é demorada, então não segura a trava da planilha enquanto espera.
    if (body.action === 'prepararAtividade') return resposta(prepararAtividade(body));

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
// Busca o Evangelho do domingo, pede ao Claude o conteúdo das atividades
// e guarda o resultado na aba "atividades" (criada sozinha). Assim o Claude
// só é chamado uma vez por domingo, mesmo com a equipe toda usando.
//
// ANTES DE USAR: em Propriedades do script, adicione
//   Propriedade: ANTHROPIC_KEY   Valor: a chave da API da Anthropic (console.anthropic.com)
// Opcional:
//   Propriedade: CLAUDE_MODELO   Valor: outro modelo, se quiser trocar o padrão
// ============================================================

const MODELO_PADRAO = 'claude-sonnet-5-5';
const FONTE_LITURGIA = 'https://liturgia.up.railway.app/v2/';

function prepararAtividade(body) {
  const data = String(body.data || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Data inválida');

  if (!body.refazer) {
    const salva = lerAtividade(data);
    if (salva) return { ok: true, atividade: salva, doCache: true };
  }

  let ev = body.textoManual && body.textoManual.texto ? {
    liturgia: String(body.textoManual.liturgia || ''),
    referencia: String(body.textoManual.referencia || ''),
    texto: String(body.textoManual.texto || '')
  } : buscarEvangelho(data);
  if (!ev) return { ok: false, semEvangelho: true };

  const atividade = pedirAoClaude(data, ev);
  atividade.data = data;
  atividade.fonte = { liturgia: ev.liturgia, referencia: ev.referencia };
  salvarAtividade(data, atividade);
  return { ok: true, atividade: atividade };
}

// Evangelho do dia pela API de liturgia diária (textos da CNBB). Devolve null se não achar.
function buscarEvangelho(data) {
  const p = data.split('-');
  try {
    const r = UrlFetchApp.fetch(FONTE_LITURGIA + '?dia=' + Number(p[2]) + '&mes=' + Number(p[1]) + '&ano=' + p[0], { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText());
    let e = j.leituras && j.leituras.evangelho;
    if (Array.isArray(e)) e = e[0];
    if (!e || !e.texto) return null;
    return { liturgia: j.liturgia || '', referencia: e.referencia || '', texto: e.texto };
  } catch (err) {
    return null;
  }
}

function pedirAoClaude(data, ev) {
  const props = PropertiesService.getScriptProperties();
  const chave = props.getProperty('ANTHROPIC_KEY');
  if (!chave) throw new Error('Falta a chave do Claude (ANTHROPIC_KEY) nas propriedades do script. Fale com a Talita.');
  const modelo = props.getProperty('CLAUDE_MODELO') || MODELO_PADRAO;

  const r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
    muteHttpExceptions: true,
    payload: JSON.stringify({
      model: modelo,
      max_tokens: 6000,
      system: INSTRUCOES_CLAUDE,
      messages: [{ role: 'user', content:
        'Data do domingo: ' + data + '\n' +
        'Celebração (como veio da fonte): ' + ev.liturgia + '\n' +
        'Referência do Evangelho: ' + ev.referencia + '\n' +
        'Texto do Evangelho:\n' + ev.texto }]
    })
  });
  if (r.getResponseCode() !== 200) throw new Error('O Claude não respondeu agora (código ' + r.getResponseCode() + '). Tente de novo em alguns minutos.');
  const out = JSON.parse(r.getContentText());
  const texto = (out.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const ini = texto.indexOf('{'), fim = texto.lastIndexOf('}');
  if (ini < 0 || fim < 0) throw new Error('A resposta do Claude veio fora do formato. Tente gerar de novo.');
  const a = JSON.parse(texto.slice(ini, fim + 1));
  if (!a.cabecalho || !Array.isArray(a.versiculos) || !a.versiculos.length || !a.atividades) throw new Error('A resposta do Claude veio incompleta. Tente gerar de novo.');
  return a;
}

const INSTRUCOES_CLAUDE = [
  'Você prepara as atividades da Evangelização Infantil da Paróquia São Francisco de Assis (Arquidiocese de São Paulo).',
  'As crianças têm de 4 a 9 anos e não estão na catequese. Elas assistem a um vídeo do Evangelho do domingo e depois fazem a atividade.',
  'Escreva em português do Brasil, com palavras simples e frases curtas, fiel à doutrina da Igreja Católica Apostólica Romana.',
  '',
  'Responda SOMENTE com um objeto JSON, sem texto antes ou depois, neste formato:',
  '{',
  ' "cabecalho": título da folha. Formato: "Domingo, <celebração>[, <Solenidade ou Festa, se for>][, <Nª Semana do Tempo Comum, só no Tempo Comum>]".',
  '   Exemplos: "Domingo, Exaltação da Santa Cruz, Festa, 24ª Semana do Tempo Comum" / "Domingo, 3º Domingo do Advento" / "Domingo, 15ª Semana do Tempo Comum".',
  ' "referencia": "Evangelho <nome do livro por extenso> capítulo X, versículos Y". Ex.: "Evangelho João capítulo 1, versículos 6-8.19-28".',
  ' "versiculos": [{"n": número do versículo, "t": texto}] com o Evangelho inteiro dividido por versículo. Copie o texto EXATAMENTE como veio, sem resumir, sem mudar palavras e sem incluir o número no texto. Não inclua "Naquele tempo" se não estiver no texto.',
  ' "trechoCentral": lista com os números dos versículos que formam o coração da mensagem, somando no máximo 600 caracteres. Prefira versículos seguidos.',
  ' "atividades": {',
  '   "cacaPalavras": {"instrucao": frase curta, "palavras": 6 a 8 palavras simples do Evangelho, cada uma com até 9 letras, sem espaço},',
  '   "labirinto": {"instrucao": frase curta ligando o labirinto ao Evangelho, "inicio": quem começa (1 ou 2 palavras), "fim": aonde chega (1 ou 2 palavras)},',
  '   "completar": {"instrucao": frase curta, "frases": 4 ou 5 itens {"antes": texto antes da lacuna, "resposta": UMA palavra, "depois": texto depois (pode ser só a pontuação)}},',
  '   "embaralhadas": {"instrucao": frase curta, "palavras": 4 ou 5 itens {"palavra": até 8 letras, "dica": frase curta}},',
  '   "ligar": {"instrucao": frase curta, "pares": 4 ou 5 itens {"esquerda": pergunta curta, "direita": resposta de 1 a 3 palavras}},',
  '   "desenhoLivre": {"instrucao": convite curto para a criança desenhar algo ligado à mensagem}',
  ' },',
  ' "promptDesenho": pedido em português para o ChatGPT gerar UM desenho para colorir sobre a cena principal do Evangelho. Inclua sempre: página de colorir infantil, só contornos pretos grossos em fundo branco, sem cinza, sem sombras, sem texto, traço simples e fofo, formato retrato (vertical), personagens bíblicos com aparência respeitosa.',
  ' "explanacao": {"mensagem": a mensagem central em uma frase que uma criança entende, "pontos": 3 a 4 frases curtas de como a catequista pode explicar, com exemplos do dia a dia da criança, "perguntas": 2 perguntas para conversar com as crianças, "oracao": oração final curta, rimada ou simples, terminando em Amém.}',
  '}'
].join('\n');

function abaAtividades() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('atividades');
  if (!sh) {
    sh = ss.insertSheet('atividades');
    sh.appendRow(['data', 'geradoEm', 'conteudo']);
  }
  return sh;
}

function lerAtividade(data) {
  const rows = abaAtividades().getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (valor(rows[i][0]) === data || String(rows[i][0]) === data) {
      try { return JSON.parse(rows[i][2]); } catch (e) { return null; }
    }
  }
  return null;
}

function salvarAtividade(data, atividade) {
  const json = JSON.stringify(atividade);
  if (json.length > 49000) return; // não cabe numa célula; segue sem guardar
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = abaAtividades();
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (valor(rows[i][0]) === data || String(rows[i][0]) === data) {
        sh.getRange(i + 1, 2, 1, 2).setValues([[new Date(), json]]);
        return;
      }
    }
    sh.appendRow(["'" + data, new Date(), json]);
  } finally {
    lock.releaseLock();
  }
}
