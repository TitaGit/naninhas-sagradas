// Registro de erros: guarda no aparelho e envia para a aba "erros" da planilha
// assim que houver conexão e código válido. Não envia dados de criança nem telefone.
// Incluir depois do script principal da página (usa api, API_URL e getToken).
(function () {
  const FILA = 'naninhas_erros';
  const ler = () => { try { return JSON.parse(localStorage.getItem(FILA) || '[]'); } catch (e) { return []; } };
  const gravar = f => { try { localStorage.setItem(FILA, JSON.stringify(f.slice(-20))); } catch (e) {} };
  const quem = () => {
    try {
      const aviso = JSON.parse(localStorage.getItem('naninhas_aviso') || 'null');
      return localStorage.getItem('naninhas_nome') || (aviso && aviso.nome) || '';
    } catch (e) { return ''; }
  };
  let enviando = false;

  function anotar(acao, mensagem) {
    const f = ler();
    f.push({
      quando: new Date().toISOString(),
      pagina: location.pathname.split('/').pop() || 'index',
      acao: String(acao).slice(0, 60),
      mensagem: String(mensagem).slice(0, 300),
      quem: quem().slice(0, 80),
      aparelho: navigator.userAgent.slice(0, 200)
    });
    gravar(f);
  }

  async function enviar() {
    const fila = ler();
    if (enviando || !fila.length || !getToken()) return;
    enviando = true;
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'logErro', token: getToken(), data: fila }),
        headers: { 'Content-Type': 'text/plain' }
      });
      const out = await res.json();
      // Só apaga o que a planilha confirmou.
      if (out && out.ok) gravar(ler().slice(fila.length));
    } catch (e) {
      // Fica na fila para a próxima vez.
    } finally {
      enviando = false;
    }
  }

  const original = window.api;
  window.api = async function (action, data, signal) {
    try {
      const out = await original(action, data, signal);
      if (out && out.ok === false && out.erro) anotar(action, out.erro);
      enviar();
      return out;
    } catch (e) {
      anotar(action, e.message);
      enviar();
      throw e;
    }
  };

  window.addEventListener('error', e => { anotar('tela', e.message + ' (linha ' + e.lineno + ')'); enviar(); });
  window.addEventListener('unhandledrejection', e => { anotar('tela', (e.reason && e.reason.message) || e.reason); enviar(); });
  enviar();
})();
