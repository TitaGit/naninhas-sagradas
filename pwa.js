// PWA: registra o service worker e controla o botão "Instalar app" da tela inicial.
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  var caixa = document.getElementById('instalar-app');
  if (!caixa) return;
  var botao = document.getElementById('instalar-btn');
  var dica = document.getElementById('instalar-dica');

  var instalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (instalado) return;

  var evento = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    evento = e;
    dica.hidden = true;
    botao.hidden = false;
    caixa.hidden = false;
  });
  window.addEventListener('appinstalled', function () { caixa.hidden = true; });

  botao.addEventListener('click', function () {
    if (!evento) return;
    evento.prompt();
    evento.userChoice.finally(function () { evento = null; caixa.hidden = true; });
  });

  // iPhone/iPad não tem botão de instalar: o jeito é pelo menu de compartilhar do Safari.
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios) {
    botao.hidden = true;
    dica.hidden = false;
    caixa.hidden = false;
  }
})();
