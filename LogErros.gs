// Arquivo separado no Apps Script: grava os erros do app na aba "erros".
// Depois de criar o arquivo, adicione no doPost, logo abaixo da checagem do código:
//   if (body.action === 'logErro') return resposta(registrarErro(body.data));

function registrarErro(lista) {
  if (!Array.isArray(lista) || !lista.length) return { ok: true };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const planilha = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = planilha.getSheetByName('erros');
    if (!sheet) {
      sheet = planilha.insertSheet('erros');
      sheet.appendRow(['quando', 'quem', 'pagina', 'acao', 'mensagem', 'aparelho']);
      sheet.setFrozenRows(1);
    }
    // O apóstrofo impede que um texto começando com "=" vire fórmula.
    const texto = v => { const s = String(v || '').slice(0, 300); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    lista.slice(0, 20).forEach(e => {
      const d = new Date(e.quando);
      sheet.appendRow([isNaN(d) ? new Date() : d, texto(e.quem), texto(e.pagina), texto(e.acao), texto(e.mensagem), texto(e.aparelho)]);
    });
    // Guarda só os 500 mais recentes.
    const sobra = sheet.getLastRow() - 501;
    if (sobra > 0) sheet.deleteRows(2, sobra);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
