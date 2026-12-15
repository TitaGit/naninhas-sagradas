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
    const peq = d.nivel === 'p';
    let palavras = (d.palavras || []).map(p => ({ orig: p, g: paraGrade(p) })).filter(p => p.g.length >= 2);
    if (peq) palavras = palavras.slice().sort((x, z) => x.g.length - z.g.length).slice(0, 5);
    const maior = Math.max(...palavras.map(p => p.g.length), 2);
    const n = peq ? Math.min(14, Math.max(8, maior + 1)) : 14;
    const grade = Array.from({ length: n }, () => Array(n).fill(''));
    const colocadas = [];
    palavras.forEach(p => {
      if (p.g.length > n) return;
      for (let tent = 0; tent < 300; tent++) {
        const sorteio = rnd();
        const [dl, dc] = peq ? (sorteio < 0.45 ? [1, 0] : [0, 1]) : (sorteio < 0.3 ? [1, 0] : sorteio < 0.6 ? [0, 1] : [1, 1]);
        const lin = Math.floor(rnd() * (dl ? n - p.g.length + 1 : n));
        const col = Math.floor(rnd() * (dc ? n - p.g.length + 1 : n));
        let ok = true;
        for (let k = 0; k < p.g.length; k++) {
          const c = grade[lin + dl * k][col + dc * k];
          if (c && c !== p.g[k]) { ok = false; break; }
        }
        if (!ok) continue;
        for (let k = 0; k < p.g.length; k++) grade[lin + dl * k][col + dc * k] = p.g[k];
        colocadas.push({ ...p, lin, col, dl, dc });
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
        if (p.dl && p.dc) {
          for (let k = 0; k < p.g.length; k++) doc.circle(gx + (p.col + k + 0.5) * lado, gy + (p.lin + k + 0.5) * lado, lado * 0.46, 'S');
          return;
        }
        const w = p.dl ? lado : lado * p.g.length, h = p.dl ? lado * p.g.length : lado;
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
    const tamCel = d.nivel === 'p' ? 14 : 6.5;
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
    const comQuadro = d.nivel === 'p';
    let y = tituloAtividade(doc, a, comQuadro ? 'Complete as frases com as palavras do quadro' : 'Complete as frases. Procure a resposta no Evangelho!');
    const frases = d.frases || [];
    const banco = embaralhar(frases.map(f => f.resposta), rnd);
    fonte(doc, 'bold', 13);
    const textoBanco = banco.join('     ');
    const lb = doc.splitTextToSize(textoBanco, a.w - 26);
    const hb = lb.length * alturaLinha(13) + 6;
    if (comQuadro) {
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4);
      doc.roundedRect(a.x + 10, y, a.w - 20, hb, 2, 2, 'S');
      doc.text(lb, a.x + a.w / 2, y + 4 + 13 * PT, { align: 'center' });
      y += hb + 8;
    } else y += 4;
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
    const peq = d.nivel === 'p';
    let itens = (d.palavras || []).slice(0, 6);
    if (peq) itens = itens.slice().sort((x, z) => paraGrade(x.palavra).length - paraGrade(z.palavra).length).slice(0, 3);
    const espaco = (a.y + a.h - y - 2) / Math.max(1, itens.length);
    const k0 = Math.min(1, espaco / 28);
    itens.forEach((it, i) => {
      const certa = paraGrade(it.palavra);
      let mist = certa.split('');
      for (let t = 0; t < 10 && mist.join('') === certa; t++) mist = embaralhar(mist, rnd);
      const lado = Math.min(9 * k0, (a.w - 30) / certa.length);
      const x0 = a.x + (a.w - lado * certa.length) / 2;
      fonte(doc, 'normal', 11 * Math.max(0.8, k0)); corTexto(doc, [70, 70, 70]);
      doc.text((i + 1) + '. ' + (it.dica || ''), a.x + 10, y + 4 * k0);
      fonte(doc, 'bold', 15 * Math.max(0.75, k0)); corTexto(doc, [0, 0, 0]);
      doc.text(mist.join('  '), a.x + a.w / 2, y + 11 * k0, { align: 'center' });
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.35);
      for (let k = 0; k < certa.length; k++) {
        doc.rect(x0 + k * lado, y + 14 * k0, lado, lado);
        if (gab || (peq && k === 0)) { corTexto(doc, gab ? COR_RESPOSTA : [0, 0, 0]); fonte(doc, 'bold', 14 * k0); doc.text(certa[k], x0 + k * lado + lado / 2, y + 14 * k0 + lado * 0.72, { align: 'center' }); }
      }
      y += espaco;
    });
  }

  function ligar(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, d.instrucao || 'Ligue cada frase à sua resposta');
    const pares = (d.pares || []).slice(0, d.nivel === 'p' ? 3 : 6);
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


  // ---------- cruzadinha (palavras e dicas do Formar palavras) ----------
  function montarCruzadinha(itens) {
    const ps = itens.map(it => ({ g: paraGrade(it.palavra), dica: it.dica || '' }))
      .filter((p, i, t) => p.g.length >= 2 && t.findIndex(q => q.g === p.g) === i)
      .sort((x, z) => z.g.length - x.g.length);
    const cel = new Map(), postas = [];
    const em = (l, c) => cel.get(l + ',' + c);
    const por = (p, l, c, v) => {
      for (let k = 0; k < p.g.length; k++) cel.set((l + (v ? k : 0)) + ',' + (c + (v ? 0 : k)), p.g[k]);
      postas.push({ ...p, l, c, v });
    };
    const serve = (p, l, c, v) => {
      const dl = v ? 1 : 0, dc = v ? 0 : 1;
      if (em(l - dl, c - dc) || em(l + dl * p.g.length, c + dc * p.g.length)) return false;
      let cruz = 0;
      for (let k = 0; k < p.g.length; k++) {
        const x = l + dl * k, y = c + dc * k, at = em(x, y);
        if (at) { if (at !== p.g[k] || postas.some(q => q.v === v && (v ? q.c === y && x >= q.l && x < q.l + q.g.length : q.l === x && y >= q.c && y < q.c + q.g.length))) return false; cruz++; }
        else if (em(x + dc, y + dl) || em(x - dc, y - dl)) return false;
      }
      return cruz > 0 && cruz < p.g.length;
    };
    let fila = ps.slice();
    if (fila.length) por(fila.shift(), 0, 0, false);
    let andou = true;
    while (fila.length && andou) {
      andou = false;
      for (let i = 0; i < fila.length && !andou; i++) {
        const p = fila[i];
        for (const q of postas.slice()) {
          for (let a = 0; a < q.g.length && !andou; a++) for (let b = 0; b < p.g.length && !andou; b++) {
            if (q.g[a] !== p.g[b]) continue;
            const v = !q.v, l = v ? q.l - b : q.l + a, c = v ? q.c + a : q.c - b;
            if (serve(p, l, c, v)) { por(p, l, c, v); fila.splice(i, 1); andou = true; }
          }
          if (andou) break;
        }
      }
    }
    if (!postas.length) return null;
    // o que não cruzou com nada entra numa linha própria, embaixo
    fila.forEach(p => { const base = Math.max(...postas.map(q => q.l + (q.v ? q.g.length - 1 : 0))); por(p, base + 2, Math.min(...postas.map(q => q.c)), false); });
    const l0 = Math.min(...postas.map(q => q.l)), c0 = Math.min(...postas.map(q => q.c));
    postas.forEach(q => { q.l -= l0; q.c -= c0; });
    postas.sort((x, z) => x.l - z.l || x.c - z.c);
    let n = 0; const nums = {};
    postas.forEach(q => { const k = q.l + ',' + q.c; if (!nums[k]) nums[k] = ++n; q.num = nums[k]; });
    return { postas, lins: Math.max(...postas.map(q => q.l + (q.v ? q.g.length : 1))), cols: Math.max(...postas.map(q => q.c + (q.v ? 1 : q.g.length))) };
  }

  function cruzadinha(doc, a, d, gab) {
    const topo = tituloAtividade(doc, a, 'Leia as dicas e complete a cruzadinha');
    const m = montarCruzadinha(d.palavras || []);
    if (!m) return;
    let tam = a.w > 180 ? 11 : 9.5, linhas, hDicas;
    const montar = () => {
      fonte(doc, 'normal', tam);
      linhas = m.postas.map(q => doc.splitTextToSize(q.num + (q.v ? ' (desce)  ' : ' (deitada)  ') + q.dica, a.w - 16));
      hDicas = linhas.reduce((t, l) => t + l.length * alturaLinha(tam) + 0.8, 0);
    };
    montar();
    while (hDicas > (a.y + a.h - topo) * 0.42 && tam > 7.5) { tam -= 0.5; montar(); }
    const lado = Math.min(12, (a.w - 16) / m.cols, (a.y + a.h - topo - hDicas - 8) / m.lins);
    const ox = a.x + (a.w - lado * m.cols) / 2, oy = topo + 1;
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.35);
    m.postas.forEach(q => {
      for (let k = 0; k < q.g.length; k++) {
        const x = ox + (q.c + (q.v ? 0 : k)) * lado, y = oy + (q.l + (q.v ? k : 0)) * lado;
        doc.rect(x, y, lado, lado);
        if (gab || (d.nivel === 'p' && k === 0)) {
          corTexto(doc, gab ? COR_RESPOSTA : [0, 0, 0]); fonte(doc, 'bold', lado * 1.7);
          doc.text(q.g[k], x + lado / 2, y + lado * 0.78, { align: 'center' });
        }
      }
    });
    corTexto(doc, [0, 0, 0]);
    m.postas.forEach(q => { fonte(doc, 'normal', Math.max(5, lado * 0.72)); doc.text(String(q.num), ox + q.c * lado + 0.5, oy + q.l * lado + lado * 0.27); });
    let y = oy + lado * m.lins + 6;
    fonte(doc, 'normal', tam);
    linhas.forEach(l => { doc.text(l, a.x + 8, y); y += l.length * alturaLinha(tam) + 0.8; });
  }

  // ---------- código secreto (palavras do caça-palavras) ----------
  function simbolo(doc, i, cx, cy, r) {
    const cheio = i % 2 ? 'F' : 'S', f = Math.floor(i / 2);
    doc.setDrawColor(0, 0, 0); doc.setFillColor(0, 0, 0); doc.setLineWidth(0.45);
    const poli = pts => doc.lines(pts.slice(1).map((p, k) => [p[0] - pts[k][0], p[1] - pts[k][1]]), pts[0][0], pts[0][1], [1, 1], cheio, true);
    const reg = (n, giro, raio2) => Array.from({ length: raio2 ? n * 2 : n }, (_, k) => {
      const t = giro + k * Math.PI * (raio2 ? 1 : 2) / n, rr = raio2 && k % 2 ? raio2 : r;
      return [cx + rr * Math.cos(t), cy + rr * Math.sin(t)];
    });
    const U = -Math.PI / 2;
    switch (f) {
      case 0: return doc.circle(cx, cy, r * 0.9, cheio);
      case 1: return doc.rect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6, cheio);
      case 2: return poli(reg(3, U));
      case 3: return poli(reg(4, U));
      case 4: return poli(reg(5, U, r * 0.45));
      case 5: return poli(reg(3, -U));
      case 6: return poli(reg(6, 0));
      case 7: { const b = r * 0.33; return poli([[-b, -r], [b, -r], [b, -b], [r, -b], [r, b], [b, b], [b, r], [-b, r], [-b, b], [-r, b], [-r, -b], [-b, -b]].map(p => [cx + p[0], cy + p[1]])); }
      case 8: return poli(reg(5, U));
      case 9: return poli([[cx - r, cy - r * 0.45], [cx + r, cy - r * 0.45], [cx + r, cy + r * 0.45], [cx - r, cy + r * 0.45]]);
      case 10: return poli([[cx - r * 0.45, cy - r], [cx + r * 0.45, cy - r], [cx + r * 0.45, cy + r], [cx - r * 0.45, cy + r]]);
      default: return poli(reg(4, U, r * 0.38));
    }
  }

  function codigoSecreto(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, 'Cada desenho é uma letra. Descubra as palavras secretas!');
    const peq = d.nivel === 'p';
    let cand = (d.palavras || []).map(paraGrade).filter(g => g.length >= 2);
    cand = peq ? cand.sort((x, z) => x.length - z.length) : embaralhar(cand, rnd);
    const palavras = [], letras = new Set();
    for (const g of cand) {
      if (palavras.length >= (peq ? 3 : 5)) break;
      const u = new Set([...letras, ...g]);
      if (u.size > (peq ? 12 : 20)) continue;
      palavras.push(g); g.split('').forEach(c => letras.add(c));
    }
    if (!palavras.length) return;
    const chave = [...letras].sort();
    const ids = embaralhar(Array.from({ length: 24 }, (_, i) => i), rnd);
    const de = {}; chave.forEach((c, i) => de[c] = ids[i]);
    const porLinha = Math.min(chave.length, Math.ceil(chave.length / (chave.length > (a.w > 180 ? 14 : 9) ? 2 : 1)));
    const cw = Math.min(13, (a.w - 16) / porLinha), ch = Math.min(14, cw * 1.15);
    chave.forEach((c, i) => {
      const l = Math.floor(i / porLinha), col = i % porLinha;
      const x = a.x + (a.w - cw * porLinha) / 2 + col * cw, yy = y + l * ch;
      doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.2); doc.rect(x, yy, cw, ch);
      simbolo(doc, de[c], x + cw / 2, yy + ch * 0.34, cw * 0.24);
      fonte(doc, 'bold', Math.min(12, cw)); corTexto(doc, [0, 0, 0]);
      doc.text(c, x + cw / 2, yy + ch * 0.9, { align: 'center' });
    });
    y += Math.ceil(chave.length / porLinha) * ch + 5;
    const passo = Math.min(30, (a.y + a.h - y - 3) / palavras.length);
    const maior = Math.max(...palavras.map(p => p.length));
    const lado = Math.min(11, (a.w - 20) / maior, (passo - 1) / 2);
    palavras.forEach(g => {
      const x0 = a.x + (a.w - lado * g.length) / 2, y0 = y + (passo - lado * 2) / 2;
      for (let k = 0; k < g.length; k++) {
        simbolo(doc, de[g[k]], x0 + k * lado + lado / 2, y0 + lado * 0.48, lado * 0.33);
        doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.35);
        doc.rect(x0 + k * lado, y0 + lado, lado, lado * 0.95);
        if (gab) { corTexto(doc, COR_RESPOSTA); fonte(doc, 'bold', lado * 1.6); doc.text(g[k], x0 + k * lado + lado / 2, y0 + lado * 1.73, { align: 'center' }); }
      }
      y += passo;
    });
  }

  // ---------- labirinto com letras (uma palavra do caça-palavras) ----------
  function labirintoLetras(doc, a, d, gab, rnd) {
    let topo = tituloAtividade(doc, a, 'Ache o caminho, junte as letras e descubra a palavra secreta!');
    const peq = d.nivel === 'p';
    const cand = (d.palavras || []).map(paraGrade).filter(g => g.length >= 3).sort((x, z) => x.length - z.length);
    if (!cand.length) return;
    const faixa = cand.filter(g => peq ? g.length <= 5 : g.length >= 6);
    const palavra = faixa.length ? faixa[Math.floor(rnd() * faixa.length)] : cand[peq ? 0 : cand.length - 1];
    const resposta = Math.min(10, (a.w - 20) / palavra.length);
    const area = { x: a.x + 8, y: topo + 5, w: a.w - 16, h: a.y + a.h - topo - 5 - resposta - 10 };
    const tamCel = peq ? 14 : 8.5;
    const cols = Math.max(5, Math.floor(area.w / tamCel)), lins = Math.max(4, Math.floor(area.h / tamCel));
    const lado = Math.min(area.w / cols, area.h / lins);
    const ox = area.x + (area.w - lado * cols) / 2, oy = area.y + (area.h - lado * lins) / 2;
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
    cel[0][0].p[0] = 0; cel[lins - 1][cols - 1].p[2] = 0;
    const ant = { '0,0': null }, fila = [[0, 0]];
    while (fila.length) {
      const [r, c] = fila.shift();
      dirs.forEach(([dr, dc, pa]) => {
        const rr = r + dr, cc = c + dc, k = rr + ',' + cc;
        if (rr < 0 || rr >= lins || cc < 0 || cc >= cols || cel[r][c].p[pa] || k in ant) return;
        ant[k] = [r, c]; fila.push([rr, cc]);
      });
    }
    const cam = []; let cur = [lins - 1, cols - 1];
    while (cur) { cam.unshift(cur); cur = ant[cur[0] + ',' + cur[1]]; }
    const pt = ([r, c]) => [ox + c * lado + lado / 2, oy + r * lado + lado / 2];
    if (gab) {
      doc.setDrawColor(240, 190, 184); doc.setLineWidth(lado * 0.45); doc.setLineCap('round'); doc.setLineJoin('round');
      for (let i = 1; i < cam.length; i++) doc.line(...pt(cam[i - 1]), ...pt(cam[i]));
    }
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.setLineCap('round');
    for (let r = 0; r < lins; r++) for (let c = 0; c < cols; c++) {
      const x = ox + c * lado, y = oy + r * lado, p = cel[r][c].p;
      if (p[0]) doc.line(x, y, x + lado, y);
      if (p[1]) doc.line(x + lado, y, x + lado, y + lado);
      if (p[2]) doc.line(x, y + lado, x + lado, y + lado);
      if (p[3]) doc.line(x, y, x, y + lado);
    }
    doc.setLineCap('butt');
    doc.setFillColor(0, 0, 0);
    const cx0 = ox + lado / 2, cx1 = ox + lado * (cols - 0.5), fy = oy + lado * lins;
    doc.triangle(cx0 - 1.8, oy - 3.2, cx0 + 1.8, oy - 3.2, cx0, oy - 0.8, 'F');
    doc.triangle(cx1 - 1.8, fy + 0.8, cx1 + 1.8, fy + 0.8, cx1, fy + 3.2, 'F');
    // letras certas espalhadas pelo caminho; letras erradas fora dele
    const usadas = new Set(cam.map(String));
    const tam = lado * (peq ? 1.55 : 2);
    fonte(doc, 'bold', tam);
    const letra = (cell, t, cor) => { corTexto(doc, cor); const [x, y] = pt(cell); doc.text(t, x, y + tam * PT * 0.35, { align: 'center' }); };
    palavra.split('').forEach((t, i) => letra(cam[Math.min(cam.length - 1, Math.floor((i + 0.5) * cam.length / palavra.length))], t, gab ? COR_RESPOSTA : [0, 0, 0]));
    const fora = [];
    for (let r = 0; r < lins; r++) for (let c = 0; c < cols; c++) if (!usadas.has(String([r, c])) && cel[r][c].p.reduce((x, z) => x + z, 0) === 3) fora.push([r, c]);
    const abc = 'ABCDEFGILMNOPRSTUV';
    embaralhar(fora, rnd).slice(0, peq ? 3 : 10).forEach(cell => letra(cell, abc[Math.floor(rnd() * abc.length)], [0, 0, 0]));
    const x0 = a.x + (a.w - resposta * palavra.length) / 2, y0 = a.y + a.h - resposta - 4;
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4);
    for (let k = 0; k < palavra.length; k++) {
      doc.rect(x0 + k * resposta, y0, resposta, resposta);
      if (gab) { corTexto(doc, COR_RESPOSTA); fonte(doc, 'bold', resposta * 1.7); doc.text(palavra[k], x0 + k * resposta + resposta / 2, y0 + resposta * 0.78, { align: 'center' }); }
    }
  }

  // ---------- versículo bagunçado (frase tirada do próprio Evangelho) ----------
  function escolherFrase(versos, centro, peq) {
    const ideal = peq ? 5 : 9, cand = [];
    (versos || []).forEach(v => {
      const t = String(v.t);
      const partes = t.split(/[.!?;:“”"‘’,]+/).concat(t.split(/[.!?;:“”"‘’]+/));
      partes.forEach(p => {
        const ps = p.replace(/[,()]/g, '').trim().split(/\s+/).filter(Boolean);
        if (ps.length < 4 || ps.length > 12) return;
        cand.push({ n: v.n, palavras: ps, nota: Math.abs(ps.length - ideal) + ((centro || []).indexOf(v.n) >= 0 ? 0 : 3) });
      });
    });
    cand.sort((x, z) => x.nota - z.nota);
    return cand[0] || null;
  }

  function versiculoBaguncado(doc, a, d, gab, rnd) {
    let y = tituloAtividade(doc, a, 'As palavras se misturaram! Escreva a frase do Evangelho na ordem certa.');
    const f = escolherFrase(d.versos, d.centro, d.nivel === 'p');
    if (!f) return;
    let mist = f.palavras;
    for (let t = 0; t < 10 && mist.join(' ') === f.palavras.join(' '); t++) mist = embaralhar(f.palavras, rnd);
    const tam = a.w > 180 ? 16 : 14, h = 10, gap = 3;
    fonte(doc, 'bold', tam);
    const linhas = []; let atual = [], w = 0;
    mist.forEach(p => {
      const pw = doc.getTextWidth(p) + 7;
      if (atual.length && w + gap + pw > a.w - 16) { linhas.push({ ps: atual, w }); atual = []; w = 0; }
      w += (atual.length ? gap : 0) + pw; atual.push({ p, pw });
    });
    if (atual.length) linhas.push({ ps: atual, w });
    y += 3;
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4);
    linhas.forEach(l => {
      let x = a.x + (a.w - l.w) / 2;
      l.ps.forEach(q => {
        doc.roundedRect(x, y, q.pw, h, 3, 3, 'S');
        doc.text(q.p, x + q.pw / 2, y + h * 0.7, { align: 'center' });
        x += q.pw + gap;
      });
      y += h + 4;
    });
    const nl = f.palavras.length > 6 ? 3 : 2;
    const passo = Math.min(20, (a.y + a.h - y - 14) / nl);
    for (let k = 1; k <= nl; k++) linhaFina(doc, a.x + 10, y + passo * k, a.x + a.w - 10);
    if (gab) {
      fonte(doc, 'bold', tam - 1); corTexto(doc, COR_RESPOSTA);
      doc.text(doc.splitTextToSize(f.palavras.join(' '), a.w - 24), a.x + 12, y + passo - 2, { lineHeightFactor: passo / ((tam - 1) * PT) });
    }
    fonte(doc, 'normal', 10); corTexto(doc, [90, 90, 90]);
    doc.text('Dica: está no versículo ' + f.n, a.x + a.w - 10, a.y + a.h - 5, { align: 'right' });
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
    cruzadinha: { nome: 'Cruzadinha', fn: cruzadinha, fonte: 'embaralhadas' },
    codigoSecreto: { nome: 'Código secreto', fn: codigoSecreto, fonte: 'cacaPalavras' },
    labirintoLetras: { nome: 'Labirinto com letras', fn: labirintoLetras, fonte: 'cacaPalavras' },
    versiculoBaguncado: { nome: 'Versículo bagunçado', fn: versiculoBaguncado },
    desenhoLivre: { nome: 'Desenho livre', fn: desenhoLivre },
    pintura: { nome: 'Desenho para pintar', fn: null }
  };

  // Selo na borda da caixa: uma estrela = para os pequenos, duas = para os grandes.
  function seloNivel(doc, area, nivel) {
    const n = nivel === 'p' ? 1 : 2, r = 2.7, x0 = area.x + 9;
    doc.setFillColor(255, 255, 255); doc.setDrawColor(255, 255, 255);
    doc.rect(x0 - 1.5, area.y - r - 0.5, n * (r * 2 + 1) + 2, r * 2 + 1, 'F');
    for (let e = 0; e < n; e++) {
      const cx = x0 + r + e * (r * 2 + 1), cy = area.y;
      const pts = Array.from({ length: 10 }, (_, k) => { const t = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.48 : r; return [cx + q * Math.cos(t), cy + q * Math.sin(t)]; });
      doc.setFillColor(0, 0, 0);
      doc.lines(pts.slice(1).map((p, k) => [p[0] - pts[k][0], p[1] - pts[k][1]]), pts[0][0], pts[0][1], [1, 1], 'F', true);
    }
  }
  const SEM_NIVEL = ['pintura', 'desenhoLivre'];

  function desenharAtividade(doc, area, tipo, dados, gab, rnd) {
    caixaPontilhada(doc, area.x, area.y, area.w, area.h);
    if (SEM_NIVEL.indexOf(tipo) < 0) seloNivel(doc, area, dados.nivel);
    if (tipo === 'pintura') return pintura(doc, area, dados.imagemPintura, (dados.atividades || {}).desenhoLivre);
    const t = TIPOS[tipo];
    if (t && t.fn) t.fn(doc, area, { ...((dados.atividades || {})[t.fonte || tipo] || {}), nivel: dados.nivel, versos: dados.versosImpressos, centro: dados.trechoCentral }, gab, rnd);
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
    let areas = L.areas;
    if (opcoes.layout === 'vertical' && tipos.length > 1) {   // em pé com duas atividades, uma em cima da outra
      const a0 = areas[0], h = (a0.h - 4) / 2;
      areas = [{ ...a0, h }, { ...a0, y: a0.y + h + 4, h }];
    }
    const niveis = opcoes.niveis || [];   // cada espaço tem o seu nível: 'p' (4 a 6) ou 'g' (7 a 9)
    areas.forEach((area, i) => desenharAtividade(doc, area, tipos[i] || 'desenhoLivre', { ...d, nivel: niveis[i] === 'p' ? 'p' : 'g' }, !!opcoes.gabarito, semente((opcoes.semente || 'x') + ':' + i + ':' + (tipos[i] || ''))));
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
