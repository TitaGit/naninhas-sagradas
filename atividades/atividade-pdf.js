/* ============================================================
   ATIVIDADES DA EVANGELIZAÇÃO INFANTIL - montagem do PDF
   Segue o padrão PSFA - EI - Atividades (layouts vertical e horizontal),
   em A4. Funciona no navegador e no Node (para teste).
   ============================================================ */
(function (g) {
  'use strict';

  const PT = 0.3528; // 1 pt em mm
  const COR_RESPOSTA = [192, 57, 43];
  const COR_LINHA = [90, 90, 90];

  // ---------- utilidades ----------
  function semente(str) {
    let h = 1779033703 ^ String(str).length;
    for (let i = 0; i < String(str).length; i++) {
      h = Math.imul(h ^ String(str).charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }
  function embaralhar(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const paraGrade = s => semAcento(s).toUpperCase().replace(/[^A-Z]/g, '');

  function prepararFontes(doc, fontes) {
    doc.addFileToVFS('EISans-Regular.ttf', fontes.regular);
    doc.addFont('EISans-Regular.ttf', 'EISans', 'normal');
    doc.addFileToVFS('EISans-Bold.ttf', fontes.bold);
    doc.addFont('EISans-Bold.ttf', 'EISans', 'bold');
    doc.addFileToVFS('EISans-Italic.ttf', fontes.italic);
    doc.addFont('EISans-Italic.ttf', 'EISans', 'italic');
  }
  function fonte(doc, estilo, tam) { doc.setFont('EISans', estilo); doc.setFontSize(tam); }
  function corTexto(doc, c) { doc.setTextColor(c[0], c[1], c[2]); }

  function linhaFina(doc, x1, y, x2) {
    doc.setLineDashPattern([], 0);
    doc.setDrawColor(COR_LINHA[0], COR_LINHA[1], COR_LINHA[2]);
    doc.setLineWidth(0.4);
    doc.line(x1, y, x2, y);
  }
  // Caixa de bordas arredondadas com pontilhado, como no modelo.
  function caixaPontilhada(doc, x, y, w, h) {
    doc.setDrawColor(40, 40, 40);
    doc.setLineWidth(0.55);
    doc.setLineCap('round');
    doc.setLineDashPattern([0.01, 1.3], 0);
    doc.roundedRect(x, y, w, h, 3.5, 3.5, 'S');
    doc.setLineDashPattern([], 0);
    doc.setLineCap('butt');
  }

  // ---------- Evangelho com números de versículo sobrescritos ----------
  // Devolve as linhas já quebradas: cada linha é uma lista de pedaços {t, sup}.
  function quebrarEvangelho(doc, versos, largura, tam) {
    const tamSup = tam * 0.62;
    const pedacos = [];
    let anterior = null;
    versos.forEach(v => {
      if (anterior !== null && v.n !== anterior + 1) pedacos.push({ t: '(...)', sup: false });
      anterior = v.n;
      const palavras = String(v.t).trim().split(/\s+/).filter(Boolean);
      palavras.forEach((p, i) => pedacos.push({ t: p, sup: false, num: i === 0 ? String(v.n) : null }));
    });
    const larg = p => {
      fonte(doc, 'italic', tam);
      let w = doc.getTextWidth(p.t);
      if (p.num) { fonte(doc, 'italic', tamSup); w += doc.getTextWidth(p.num) + 0.2; }
      return w;
    };
    fonte(doc, 'italic', tam);
    const espaco = doc.getTextWidth(' ');
    const linhas = [];
    let atual = [], wAtual = 0;
    pedacos.forEach(p => {
      const w = larg(p);
      const extra = atual.length ? espaco : 0;
      if (atual.length && wAtual + extra + w > largura) { linhas.push(atual); atual = []; wAtual = 0; }
      atual.push(p);
      wAtual += (atual.length > 1 ? espaco : 0) + w;
    });
    if (atual.length) linhas.push(atual);
    return linhas;
  }
  function alturaLinha(tam) { return tam * PT * 1.18; }

  function cabeEvangelho(doc, versos, largura, alturaMax, tam) {
    const linhas = quebrarEvangelho(doc, versos, largura, tam);
    return linhas.length * alturaLinha(tam) <= alturaMax + 0.01;
  }

  function desenharEvangelho(doc, versos, x, y, largura, tam) {
    const linhas = quebrarEvangelho(doc, versos, largura, tam);
    const tamSup = tam * 0.62;
    corTexto(doc, [0, 0, 0]);
    let yy = y + tam * PT * 0.85;
    fonte(doc, 'italic', tam);
    const espaco = doc.getTextWidth(' ');
    linhas.forEach(l => {
      let xx = x;
      l.forEach((p, i) => {
        if (i) xx += espaco;
        if (p.num) {
          fonte(doc, 'italic', tamSup);
          doc.text(p.num, xx, yy - tam * PT * 0.32);
          xx += doc.getTextWidth(p.num) + 0.2;
        }
        fonte(doc, 'italic', tam);
        doc.text(p.t, xx, yy);
        xx += doc.getTextWidth(p.t);
      });
      yy += alturaLinha(tam);
    });
  }

  // ---------- áreas do layout (mm, A4) ----------
  const LAYOUT = {
    vertical: {
      formato: 'portrait', W: 210, H: 297,
      logo: { x: 7, y: 6, w: 30 },
      titulo: { x: 41, y: 9.5, w: 161, tam: 12, maxLinhas: 1 },
      linha1: { x1: 41, x2: 202, y: 16.5 },
      ref: { x: 41, y: 20.8, tam: 9 },
      evangelho: { x: 41, y: 23.2, w: 161, h: 30, tam: 10 },
      linha2: { x1: 8, x2: 202, y: 55 },
      nome: { x: 8, y: 62, x2: 202 },
      areas: [{ x: 8, y: 66.5, w: 194, h: 223 }]
    },
    horizontal: {
      formato: 'landscape', W: 297, H: 210,
      logo: { x: 7, y: 6, w: 27 },
      titulo: { x: 37, y: 8.5, w: 111, tam: 16, maxLinhas: 2 },
      linha1: { x1: 37, x2: 148, y: 26 },
      ref: { x: 37, y: 31, tam: 12 },
      evangelho: { x: 9, y: 36.5, w: 139, h: 30, tam: 10 },
      linha2: { x1: 9, x2: 148, y: 69 },
      nome: { x: 153, y: 13, x2: 290 },
      areas: [{ x: 8, y: 72.5, w: 140, h: 130 }, { x: 153, y: 19.5, w: 137, h: 183 }]
    }
  };

  // ---------- atividades ----------
  function tituloAtividade(doc, a, texto) {
    fonte(doc, 'bold', 13);
    corTexto(doc, [0, 0, 0]);
    const linhas = doc.splitTextToSize(texto, a.w - 12);
    doc.text(linhas, a.x + a.w / 2, a.y + 8, { align: 'center' });
    return a.y + 8 + (linhas.length - 1) * alturaLinha(13) + 5;
  }

  function cacaPalavras(doc, a, d, gab, rnd) {
    let topo = tituloAtividade(doc, a, d.instrucao || 'Encontre as palavras escondidas!');
    const palavras = (d.palavras || []).map(p => ({ orig: p, g: paraGrade(p) })).filter(p => p.g.length >= 2);
    const maior = Math.max(8, ...palavras.map(p => p.g.length));
    const n = Math.min(14, Math.max(10, maior + 1));
    const grade = Array.from({ length: n }, () => Array(n).fill(''));
    const colocadas = [];
    palavras.forEach(p => {
      if (p.g.length > n) return;
      for (let tent = 0; tent < 300; tent++) {
        const vert = rnd() < 0.45;
        const lin = Math.floor(rnd() * (vert ? n - p.g.length + 1 : n));
        const col = Math.floor(rnd() * (vert ? n : n - p.g.length + 1));
        let ok = true;
        for (let k = 0; k < p.g.length; k++) {
          const c = grade[vert ? lin + k : lin][vert ? col : col + k];
          if (c && c !== p.g[k]) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < p.g.length; k++) grade[vert ? lin + k : lin][vert ? col : col + k] = p.g[k];
        colocadas.push({ ...p, lin, col, vert });
        return;
      }
    });
    const letras = 'ABCDEFGHIJLMNOPRSTUV';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!grade[i][j]) grade[i][j] = letras[Math.floor(rnd() * letras.length)];

    const espLista = 24;
    const lado = Math.min((a.w - 16) / n, (a.y + a.h - topo - espLista - 4) / n);
    const gx = a.x + (a.w - lado * n) / 2, gy = topo + 1;
    doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.2);
    doc.rect(gx, gy, lado * n, lado * n);
    fonte(doc, 'bold', Math.min(16, lado * 1.9));
    corTexto(doc, [0, 0, 0]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      doc.text(grade[i][j], gx + j * lado + lado / 2, gy + i * lado + lado * 0.68, { align: 'center' });
    }
    if (gab) {
      doc.setDrawColor(...COR_RESPOSTA); doc.setLineWidth(0.5);
      colocadas.forEach(p => {
        const w = p.vert ? lado : lado * p.g.length, h = p.vert ? lado * p.g.length : lado;
        doc.roundedRect(gx + p.col * lado + 0.6, gy + p.lin * lado + 0.6, w - 1.2, h - 1.2, lado / 2.4, lado / 2.4, 'S');
      });
    }
    // lista de palavras
    fonte(doc, 'bold', 12);
    const itens = colocadas.map(p => String(p.orig).toUpperCase());
    const ly = gy + lado * n + 7;
    const cols = itens.length > 4 ? Math.ceil(itens.length / 2) : itens.length;
    const larguraCol = (a.w - 16) / Math.max(1, cols);
    itens.forEach((t, i) => {
      const c = i % cols, l = Math.floor(i / cols);
      const cx = a.x + 8 + c * larguraCol + larguraCol / 2, tw = doc.getTextWidth(t);
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.3);
      doc.rect(cx - tw / 2 - 5, ly + l * 7 - 3, 3, 3);
      doc.text(t, cx + 0, ly + l * 7, { align: 'center' });
    });
  }

  function labirinto(doc, a, d, gab, rnd) {
    const topo = tituloAtividade(doc, a, d.instrucao || 'Ajude a encontrar o caminho!');
    const rotulo = 9;
    const area = { x: a.x + 8, y: topo + rotulo, w: a.w - 16, h: a.y + a.h - topo - rotulo * 2 - 3 };
    const tamCel = 9.5;
    const cols = Math.max(6, Math.floor(area.w / tamCel)), lins = Math.max(6, Math.floor(area.h / tamCel));
    const lado = Math.min(area.w / cols, area.h / lins);
    const ox = area.x + (area.w - lado * cols) / 2, oy = area.y + (area.h - lado * lins) / 2;
    // paredes: N L S O
    const cel = Array.from({ length: lins }, () => Array.from({ length: cols }, () => ({ p: [1, 1, 1, 1], v: false })));
    const pilha = [[0, 0]]; cel[0][0].v = true;
    const dirs = [[-1, 0, 0, 2], [0, 1, 1, 3], [1, 0, 2, 0], [0, -1, 3, 1]];
    while (pilha.length) {
      const [r, c] = pilha[pilha.length - 1];
      const viz = dirs.filter(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && rr < lins && cc >= 0 && cc < cols && !cel[rr][cc].v; });
      if (!viz.length) { pilha.pop(); continue; }
      const [dr, dc, pa, pb] = viz[Math.floor(rnd() * viz.length)];
      cel[r][c].p[pa] = 0; cel[r + dr][c + dc].p[pb] = 0; cel[r + dr][c + dc].v = true;
      pilha.push([r + dr, c + dc]);
    }
    cel[0][0].p[0] = 0; cel[lins - 1][cols - 1].p[2] = 0; // entrada em cima, saída embaixo
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.setLineCap('round');
    for (let r = 0; r < lins; r++) for (let c = 0; c < cols; c++) {
      const x = ox + c * lado, y = oy + r * lado, p = cel[r][c].p;
      if (p[0]) doc.line(x, y, x + lado, y);
      if (p[1]) doc.line(x + lado, y, x + lado, y + lado);
      if (p[2]) doc.line(x, y + lado, x + lado, y + lado);
      if (p[3]) doc.line(x, y, x, y + lado);
    }
    doc.setLineCap('butt');
    fonte(doc, 'bold', 12); corTexto(doc, [0, 0, 0]);
    doc.setFillColor(0, 0, 0);
    const cx0 = ox + lado / 2, cx1 = ox + lado * (cols - 0.5);
    doc.triangle(cx0 - 1.8, oy - 3.2, cx0 + 1.8, oy - 3.2, cx0, oy - 0.8, 'F');
    doc.text(d.inicio || 'Início', cx0 + 3.5, oy - 1.8);
    doc.triangle(cx1 - 1.8, oy + lado * lins + 0.8, cx1 + 1.8, oy + lado * lins + 0.8, cx1, oy + lado * lins + 3.2, 'F');
    doc.text(d.fim || 'Chegada', cx1 - 3.5, oy + lado * lins + 3.6, { align: 'right' });
    if (gab) {
      // menor caminho (BFS)
      const ant = {}; const fila = [[0, 0]]; ant['0,0'] = null;
      while (fila.length) {
        const [r, c] = fila.shift();
        if (r === lins - 1 && c === cols - 1) break;
        dirs.forEach(([dr, dc, pa]) => {
          const rr = r + dr, cc = c + dc, k = rr + ',' + cc;
          if (rr < 0 || rr >= lins || cc < 0 || cc >= cols || cel[r][c].p[pa] || k in ant) return;
          ant[k] = [r, c]; fila.push([rr, cc]);
        });
      }
      const cam = []; let cur = [lins - 1, cols - 1];
      while (cur) { cam.unshift(cur); cur = ant[cur[0] + ',' + cur[1]]; }
      doc.setDrawColor(...COR_RESPOSTA); doc.setLineWidth(1.4); doc.setLineCap('round'); doc.setLineJoin('round');
      const pt = ([r, c]) => [ox + c * lado + lado / 2, oy + r * lado + lado / 2];
      doc.line(ox + lado / 2, oy - 1, ...pt(cam[0]));
      for (let i = 1; i < cam.length; i++) doc.line(...pt(cam[i - 1]), ...pt(cam[i]));
      const fimPt = pt(cam[cam.length - 1]);
      doc.line(fimPt[0], fimPt[1], fimPt[0], oy + lado * lins + 1);
      doc.setLineCap('butt');
    }
  }

  function completar(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, d.instrucao || 'Complete as frases com as palavras do quadro');
    const frases = d.frases || [];
    const banco = embaralhar(frases.map(f => f.resposta), rnd);
    fonte(doc, 'bold', 13);
    const textoBanco = banco.join('     ');
    const lb = doc.splitTextToSize(textoBanco, a.w - 26);
    const hb = lb.length * alturaLinha(13) + 6;
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4);
    doc.roundedRect(a.x + 10, y, a.w - 20, hb, 2, 2, 'S');
    doc.text(lb, a.x + a.w / 2, y + 4 + 13 * PT, { align: 'center' });
    y += hb + 8;
    const espaco = (a.y + a.h - y - 4) / Math.max(1, frases.length);
    const tam = 13;
    frases.forEach((f, i) => {
      fonte(doc, 'normal', tam); corTexto(doc, [0, 0, 0]);
      const branco = '______________';
      const depois = String(f.depois || '').trim();
      const txt = (i + 1) + '. ' + (f.antes || '') + ' ' + branco + (/^[.,!?;:]/.test(depois) ? '' : ' ') + depois;
      const ls = doc.splitTextToSize(txt.replace(/\s+/g, ' '), a.w - 20);
      doc.text(ls, a.x + 10, y + tam * PT);
      if (gab) {
        // posiciona a resposta sobre o primeiro branco
        for (let k = 0; k < ls.length; k++) {
          const pos = ls[k].indexOf('___');
          if (pos >= 0) {
            const xb = a.x + 10 + doc.getTextWidth(ls[k].slice(0, pos));
            fonte(doc, 'bold', tam); corTexto(doc, COR_RESPOSTA);
            doc.text(f.resposta, xb + doc.getTextWidth(branco) / 2 - 1, y + tam * PT + k * alturaLinha(tam) - 1, { align: 'center' });
            break;
          }
        }
      }
      y += Math.max(espaco, ls.length * alturaLinha(tam) + 4);
    });
  }

  function embaralhadas(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, d.instrucao || 'Desembaralhe as letras e descubra a palavra');
    const itens = (d.palavras || []).slice(0, 6);
    const espaco = (a.y + a.h - y - 2) / Math.max(1, itens.length);
    itens.forEach((it, i) => {
      const certa = paraGrade(it.palavra);
      let mist = certa.split('');
      for (let t = 0; t < 10 && mist.join('') === certa; t++) mist = embaralhar(mist, rnd);
      const lado = Math.min(9, (a.w - 30) / certa.length);
      const x0 = a.x + (a.w - lado * certa.length) / 2;
      fonte(doc, 'normal', 11); corTexto(doc, [70, 70, 70]);
      doc.text((i + 1) + '. ' + (it.dica || ''), a.x + 10, y + 4);
      fonte(doc, 'bold', 15); corTexto(doc, [0, 0, 0]);
      doc.text(mist.join('  '), a.x + a.w / 2, y + 11, { align: 'center' });
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.35);
      for (let k = 0; k < certa.length; k++) {
        doc.rect(x0 + k * lado, y + 14, lado, lado);
        if (gab) { corTexto(doc, COR_RESPOSTA); fonte(doc, 'bold', 14); doc.text(certa[k], x0 + k * lado + lado / 2, y + 14 + lado * 0.72, { align: 'center' }); }
      }
      y += Math.max(espaco, 28);
    });
  }

  function ligar(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, d.instrucao || 'Ligue cada frase à sua resposta');
    const pares = (d.pares || []).slice(0, 6);
    const direita = embaralhar(pares.map((p, i) => i), rnd);
    const passo = (a.y + a.h - y - 4) / Math.max(1, pares.length);
    const colE = a.x + 8, wE = a.w * 0.46, colD = a.x + a.w * 0.64, wD = a.w * 0.32;
    const pE = [], pD = [];
    const tl = a.w > 180 ? 15 : 12;
    pares.forEach((p, i) => {
      const yy = y + passo * i + passo / 2;
      fonte(doc, 'normal', tl); corTexto(doc, [0, 0, 0]);
      const le = doc.splitTextToSize(p.esquerda, wE - 6);
      doc.text(le, colE, yy - (le.length - 1) * alturaLinha(tl) / 2 + 1.5);
      doc.setFillColor(0, 0, 0); doc.circle(colE + wE, yy, 1.2, 'F'); pE.push([colE + wE, yy]);
      const q = pares[direita[i]];
      fonte(doc, 'bold', tl);
      const ld = doc.splitTextToSize(q.direita, wD);
      doc.text(ld, colD + 4, yy - (ld.length - 1) * alturaLinha(tl) / 2 + 1.5);
      doc.circle(colD, yy, 1.2, 'F'); pD[direita[i]] = [colD, yy];
    });
    if (gab) {
      doc.setDrawColor(...COR_RESPOSTA); doc.setLineWidth(0.8);
      pares.forEach((p, i) => doc.line(pE[i][0], pE[i][1], pD[i][0], pD[i][1]));
    }
  }

  function desenhoLivre(doc, a, d) {
    tituloAtividade(doc, a, d.instrucao || 'Desenhe o que você entendeu do Evangelho');
  }

  function pintura(doc, a, img, livre) {
    if (!img) { desenhoLivre(doc, a, livre || {}); return; }
    const props = doc.getImageProperties(img);
    const m = 4;
    const esc = Math.min((a.w - m * 2) / props.width, (a.h - m * 2) / props.height);
    const w = props.width * esc, h = props.height * esc;
    doc.addImage(img, props.fileType || 'JPEG', a.x + (a.w - w) / 2, a.y + (a.h - h) / 2, w, h, undefined, 'FAST');
  }

  const TIPOS = {
    cacaPalavras: { nome: 'Caça-palavras', fn: cacaPalavras },
    labirinto: { nome: 'Labirinto', fn: labirinto },
    completar: { nome: 'Complete a frase', fn: completar },
    embaralhadas: { nome: 'Formar palavras', fn: embaralhadas },
    ligar: { nome: 'Ligar', fn: ligar },
    desenhoLivre: { nome: 'Desenho livre', fn: desenhoLivre },
    pintura: { nome: 'Desenho para pintar', fn: null }
  };

  function desenharAtividade(doc, area, tipo, dados, gab, rnd) {
    caixaPontilhada(doc, area.x, area.y, area.w, area.h);
    if (tipo === 'pintura') return pintura(doc, area, dados.imagemPintura, (dados.atividades || {}).desenhoLivre);
    const t = TIPOS[tipo];
    if (t && t.fn) t.fn(doc, area, (dados.atividades || {})[tipo] || {}, gab, rnd);
  }

  // ---------- página ----------
  function cabecalho(doc, L, dados, logo) {
    if (logo) {
      const p = doc.getImageProperties(logo);
      doc.addImage(logo, 'JPEG', L.logo.x, L.logo.y, L.logo.w, L.logo.w * p.height / p.width, undefined, 'FAST');
    }
    corTexto(doc, [0, 0, 0]);
    fonte(doc, 'bold', L.titulo.tam);
    let lt = doc.splitTextToSize(dados.cabecalho || '', L.titulo.w);
    let tam = L.titulo.tam;
    while (lt.length > L.titulo.maxLinhas && tam > 9) { tam -= 0.5; fonte(doc, 'bold', tam); lt = doc.splitTextToSize(dados.cabecalho || '', L.titulo.w); }
    const baseT = L.linha1.y - 1.6 - (lt.length - 1) * alturaLinha(tam);
    doc.text(lt, L.titulo.x, baseT);
    linhaFina(doc, L.linha1.x1, L.linha1.y, L.linha1.x2);
    fonte(doc, 'normal', L.ref.tam); corTexto(doc, [60, 60, 60]);
    doc.text(dados.referencia || '', L.ref.x, L.ref.y);
    desenharEvangelho(doc, dados.versosImpressos, L.evangelho.x, L.evangelho.y, L.evangelho.w, L.evangelho.tam);
    linhaFina(doc, L.linha2.x1, L.linha2.y, L.linha2.x2);
    fonte(doc, 'bold', 13); corTexto(doc, [0, 0, 0]);
    doc.text('NOME:', L.nome.x, L.nome.y);
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.3);
    doc.line(L.nome.x + doc.getTextWidth('NOME:') + 2, L.nome.y + 0.8, L.nome.x2, L.nome.y + 0.8);
  }

  function seloGabarito(doc, L) {
    fonte(doc, 'bold', 9); corTexto(doc, COR_RESPOSTA);
    doc.text('GABARITO DA CATEQUISTA', L.W - 8, 4.5, { align: 'right' });
  }

  function paginaExplicacao(doc, L, dados) {
    const e = dados.explanacao;
    if (!e) return;
    doc.addPage('a4', L.formato);
    const M = 16, W = L.W - M * 2;
    let y = 20;
    corTexto(doc, [0, 0, 0]);
    fonte(doc, 'bold', 16); doc.text('Para a catequista', M, y); y += 5;
    fonte(doc, 'normal', 10); corTexto(doc, [90, 90, 90]);
    doc.text(semQuebra(dados.cabecalho) + ' · ' + (dados.referencia || ''), M, y + 1); y += 5;
    linhaFina(doc, M, y, L.W - M); y += 8;
    const bloco = (titulo, texto, lista) => {
      fonte(doc, 'bold', 12); corTexto(doc, [0, 0, 0]); doc.text(titulo, M, y); y += 6;
      fonte(doc, 'normal', 11.5);
      if (texto) { const l = doc.splitTextToSize(texto, W); doc.text(l, M, y); y += l.length * alturaLinha(11.5) + 4; }
      (lista || []).forEach(item => {
        const l = doc.splitTextToSize(item, W - 6);
        doc.text('•', M + 1, y); doc.text(l, M + 6, y); y += l.length * alturaLinha(11.5) + 2;
      });
      if (lista) y += 3;
    };
    if (e.mensagem) bloco('A mensagem em uma frase', e.mensagem);
    if (e.pontos && e.pontos.length) bloco('Como explicar para as crianças', null, e.pontos);
    if (e.perguntas && e.perguntas.length) bloco('Perguntas para conversar', null, e.perguntas);
    if (e.oracao) bloco('Oração final', e.oracao);
  }
  const semQuebra = s => String(s || '').replace(/\s+/g, ' ');

  /**
   * dados: { cabecalho, referencia, versiculos:[{n,t}], selecionados:[n], atividades:{...},
   *          imagemPintura, explanacao }
   * opcoes: { jsPDF, layout:'horizontal'|'vertical', tipos:[tipo1, tipo2], gabarito, fontes, logo, semente }
   */
  function gerar(opcoes, dados) {
    const L = LAYOUT[opcoes.layout] || LAYOUT.horizontal;
    const doc = new opcoes.jsPDF({ orientation: L.formato, unit: 'mm', format: 'a4' });
    prepararFontes(doc, opcoes.fontes);
    const sel = dados.selecionados && dados.selecionados.length ? dados.selecionados : dados.versiculos.map(v => v.n);
    const d = { ...dados, versosImpressos: dados.versiculos.filter(v => sel.indexOf(v.n) >= 0) };
    cabecalho(doc, L, d, opcoes.logo);
    const tipos = opcoes.tipos || [];
    // a mesma semente gera a mesma grade na folha da criança e no gabarito
    L.areas.forEach((area, i) => desenharAtividade(doc, area, tipos[i] || 'desenhoLivre', d, !!opcoes.gabarito, semente((opcoes.semente || 'x') + ':' + i + ':' + (tipos[i] || ''))));
    if (opcoes.gabarito) { seloGabarito(doc, L); paginaExplicacao(doc, L, d); }
    return doc;
  }

  // Diz se os versículos escolhidos cabem no espaço do Evangelho do layout.
  function cabe(opcoes, versos) {
    const L = LAYOUT[opcoes.layout] || LAYOUT.horizontal;
    const doc = new opcoes.jsPDF({ orientation: L.formato, unit: 'mm', format: 'a4' });
    prepararFontes(doc, opcoes.fontes);
    return cabeEvangelho(doc, versos, L.evangelho.w, L.evangelho.h, L.evangelho.tam);
  }

  g.AtividadePDF = { gerar, cabe, TIPOS };
})(typeof window !== 'undefined' ? window : globalThis);
