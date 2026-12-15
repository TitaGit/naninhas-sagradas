// Service worker do app da Evangelização Infantil.
// Guarda só os arquivos do próprio app. As chamadas ao Apps Script (script.google.com)
// passam direto pela rede, porque os dados das naninhas têm que ser sempre os atuais.
// Para publicar uma versão nova, aumente o número em VERSAO.
const VERSAO = 'v10';
const CACHE = 'evangelizacao-' + VERSAO;

const ARQUIVOS = [
  './',
  'index.html',
  'naninhas.html',
  'atividades.html',
  'avisos.html',
  'log-erros.js',
  'pwa.js',
  'manifest.webmanifest',
  'atividades/atividade-assets.js',
  'atividades/atividade-pdf.js',
  'atividades/jspdf.umd.min.js',
  'atividades/EISans-regular.ttf',
  'atividades/EISans-bold.ttf',
  'atividades/logo-ei.jpg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE).then(cache =>
      // Um arquivo que falhe não pode impedir a instalação dos outros.
      Promise.all(ARQUIVOS.map(a => cache.add(a).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(c => c.startsWith('evangelizacao-') && c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const req = evento.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Apps Script e qualquer outro site: direto pela rede

  // Páginas: rede primeiro (pega sempre a versão mais nova), cache se estiver sem internet.
  if (req.mode === 'navigate') {
    evento.respondWith(
      fetch(req.url, { cache: 'no-cache' }).then(res => {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put(req, copia));
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
    );
    return;
  }

  // Demais arquivos: responde do cache e atualiza em segundo plano.
  evento.respondWith(
    caches.match(req, { ignoreSearch: true }).then(emCache => {
      const rede = fetch(req).then(res => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
        }
        return res;
      }).catch(() => emCache);
      return emCache || rede;
    })
  );
});
