// ─── script.js ────────────────────────────────────────────────────────────────
// Arquivo principal: tabuleiro, peças, movimentos, eventos e placar.
// A IA está separada em ia.js (carregado após este arquivo).
// ──────────────────────────────────────────────────────────────────────────────

const canvas = document.getElementById('tabuleiro');
const ctx = canvas.getContext('2d');
const turnoEl = document.getElementById('turno');
const btnReiniciar = document.getElementById('reiniciar');

const TAMANHO = 8;
const CELULA = canvas.width / TAMANHO;

// Cores
const COR_CASA_CLARA = '#f0d9b5';
const COR_CASA_ESCURA = '#b58863';
const COR_DESTAQUE = 'rgba(0, 200, 100, 0.45)';
const COR_CAPTURA = 'rgba(220, 50, 50, 0.45)';
const COR_PECA_BRANCA = '#f5f5f5';
const COR_PECA_PRETA = '#222222';
const COR_DAMA = '#e2b96f';

// ─── Estado do jogo ───────────────────────────────────────────────────────────
let tabuleiro = [];
let turno = 'branca';
let selecionado = null;
let movimentosValidos = [];

// configurações definidas pelo modal
let corJogador = 'branca';   // cor escolhida pelo jogador humano
let nivelIA = 1;          // 1 = fácil, 2 = médio, 3 = difícil
let corIA = 'preta';    // oposto ao jogador

// placar de vitórias por sessão
let pontosJogador = 0;
let pontosIA = 0;

// flag para bloquear cliques enquanto a IA "pensa"
let aguardandoIA = false;

// ─── Modal ────────────────────────────────────────────────────────────────────
// lógica de exibição e controle do modal de configuração
const modalOverlay = document.getElementById('modal-overlay');
const btnIniciarJogo = document.getElementById('btn-iniciar-jogo');
const botoesCor = document.querySelectorAll('.btn-cor');
const botoesNivel = document.querySelectorAll('.btn-nivel');

botoesCor.forEach(btn => {
  btn.addEventListener('click', () => {
    botoesCor.forEach(b => b.classList.remove('selecionado'));
    btn.classList.add('selecionado');
    corJogador = btn.dataset.cor;
  });
});

botoesNivel.forEach(btn => {
  btn.addEventListener('click', () => {
    botoesNivel.forEach(b => b.classList.remove('selecionado'));
    btn.classList.add('selecionado');
    nivelIA = parseInt(btn.dataset.nivel);
  });
});

btnIniciarJogo.addEventListener('click', () => {
  corIA = corJogador === 'branca' ? 'preta' : 'branca';
  modalOverlay.classList.add('oculto');
  inicializar();
});

// botão reiniciar reabre o modal
btnReiniciar.addEventListener('click', () => {
  modalOverlay.classList.remove('oculto');
});
// FIM Modal

// ─── Inicialização ────────────────────────────────────────────────────────────
function inicializar() {
  tabuleiro = [];
  turno = 'branca';
  selecionado = null;
  movimentosValidos = [];
  aguardandoIA = false; 

  for (let r = 0; r < TAMANHO; r++) {
    tabuleiro[r] = [];
    for (let c = 0; c < TAMANHO; c++) {
      tabuleiro[r][c] = null;
    }
  }

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      if ((r + c) % 2 === 1) tabuleiro[r][c] = { cor: 'preta', dama: false };
    }
  }
  
  for (let r = 5; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      if ((r + c) % 2 === 1) tabuleiro[r][c] = { cor: 'branca', dama: false };
    }
  }

  atualizarInfo();
  desenhar();

  // NOVO: se IA joga primeiro (jogador escolheu pretas), dispara IA
  if (turno === corIA) agendarIA();
}

// ===== Desenho ──────────────────────────────────────────────────────────────────
function desenhar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  desenharTabuleiro();
  desenharDestaques();
  colocarPecas();
}

function desenharTabuleiro() {
  for (let r = 0; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COR_CASA_CLARA : COR_CASA_ESCURA;
      ctx.fillRect(c * CELULA, r * CELULA, CELULA, CELULA);
    }
  }
}

function desenharDestaques() {
  if (!selecionado) return;
  const { r, c } = selecionado;

  ctx.fillStyle = COR_DESTAQUE;
  ctx.fillRect(c * CELULA, r * CELULA, CELULA, CELULA);

  for (const mov of movimentosValidos) {
    const cor = mov.captura ? COR_CAPTURA : COR_DESTAQUE;
    ctx.fillStyle = cor;
    ctx.fillRect(mov.c * CELULA, mov.r * CELULA, CELULA, CELULA);

    ctx.fillStyle = mov.captura ? 'rgba(220,50,50,0.85)' : 'rgba(0,180,80,0.85)';
    ctx.beginPath();
    ctx.arc(mov.c * CELULA + CELULA / 2, mov.r * CELULA + CELULA / 2, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharPeca(r, c, peca) {
  const cx = c * CELULA + CELULA / 2;
  const cy = r * CELULA + CELULA / 2;
  const raio = CELULA / 2 - 8;

  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;

  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.fillStyle = peca.cor === 'branca' ? COR_PECA_BRANCA : COR_PECA_PRETA;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = peca.cor === 'branca' ? '#ccc' : '#555';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, raio - 6, 0, Math.PI * 2);
  ctx.strokeStyle = peca.cor === 'branca' ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (peca.dama) desenharCoroa(cx, cy, raio, peca.cor);
}

function colocarPecas() {
  for (let r = 0; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      const peca = tabuleiro[r][c];
      if (peca) desenharPeca(r, c, peca);
    }
  }
}

function desenharCoroa(cx, cy, raio, cor) {
  const t = raio * 0.5;

  const baseY = cy + t * 0.25;
  const topoY = cy - t * 0.45;

  ctx.fillStyle = COR_DAMA;
  ctx.strokeStyle = cor === 'branca' ? '#8b6914' : '#e2b96f';
  ctx.lineWidth = 1.5;

  // sombra leve (igual à peça)
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;

  ctx.beginPath();

  // base esquerda
  ctx.moveTo(cx - t * 0.8, baseY);

  // subida lateral
  ctx.lineTo(cx - t * 0.8, cy - t * 0.1);

  // pico esquerdo
  ctx.lineTo(cx - t * 0.4, topoY);

  // vale
  ctx.lineTo(cx - t * 0.15, cy - t * 0.05);

  // pico central (menos exagerado agora)
  ctx.lineTo(cx, topoY - t * 0.2);

  // vale
  ctx.lineTo(cx + t * 0.15, cy - t * 0.05);

  // pico direito
  ctx.lineTo(cx + t * 0.4, topoY);

  // descida lateral
  ctx.lineTo(cx + t * 0.8, cy - t * 0.1);

  // base direita
  ctx.lineTo(cx + t * 0.8, baseY);

  ctx.closePath();
  ctx.fill();

  // remove sombra
  ctx.shadowColor = 'transparent';

  ctx.stroke();

  // detalhe: linha de base (deixa mais sólido)
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.6, baseY - 1);
  ctx.lineTo(cx + t * 0.6, baseY - 1);
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ─── Lógica de movimentos ─────────────────────────────────────────────────────
function calcularMovimentos(r, c, tab) {
  tab = tab || tabuleiro;
  const peca = tab[r][c];
  if (!peca) return [];

  const movs = [];

  const direcoesMovimento = peca.dama
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : peca.cor === 'branca' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];

  const direcoesCaptura = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  if (!peca.dama) {
    for (const [dr, dc] of direcoesMovimento) {
      const nr = r + dr, nc = c + dc;
      if (dentro(nr, nc) && !tab[nr][nc]) {
        movs.push({ r: nr, c: nc, captura: false });
      }
    }
    for (const [dr, dc] of direcoesCaptura) {
      const nr = r + dr, nc = c + dc;
      if (!dentro(nr, nc)) continue;
      if (tab[nr][nc] && tab[nr][nc].cor !== peca.cor) {
        const pr = nr + dr, pc = nc + dc;
        if (dentro(pr, pc) && !tab[pr][pc]) {
          movs.push({ r: pr, c: pc, captura: true, capturaR: nr, capturaC: nc });
        }
      }
    }
  } else {
    // Dama: movimentos em raio livre
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      let nr = r + dr, nc = c + dc;
      let inimigoR = null, inimigoC = null, encontrouInimigo = false;

      while (dentro(nr, nc)) {
        if (!tab[nr][nc]) {
          if (!encontrouInimigo) {
            movs.push({ r: nr, c: nc, captura: false });
          } else {
            movs.push({ r: nr, c: nc, captura: true, capturaR: inimigoR, capturaC: inimigoC });
          }
        } else {
          if (tab[nr][nc].cor === peca.cor) break;
          if (!encontrouInimigo) {
            encontrouInimigo = true;
            inimigoR = nr; inimigoC = nc;
          } else break;
        }
        nr += dr; nc += dc;
      }
    }
  }

  return movs;
}

function temCaptura(cor, tab) {
  tab = tab || tabuleiro;
  for (let r = 0; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      const peca = tab[r][c];
      if (!peca || peca.cor !== cor) continue;
      if (calcularMovimentos(r, c, tab).some(m => m.captura)) return true;
    }
  }
  return false;
}

// ─── Mover peça ───────────────────────────────────────────────────────────────
function mover(destR, destC) {
  if (!selecionado) return;

  const { r, c } = selecionado;
  const mov = movimentosValidos.find(m => m.r === destR && m.c === destC);
  if (!mov) return;

  aplicarMovimento(tabuleiro, r, c, mov);

  // Verifica captura em cadeia
  if (mov.captura) {
    const capturasCadeia = calcularMovimentos(destR, destC).filter(m => m.captura);
    if (capturasCadeia.length > 0) {
      selecionado = { r: destR, c: destC };
      movimentosValidos = capturasCadeia;
      desenhar();
      return;
    }
  }

  selecionado = null;
  movimentosValidos = [];
  turno = turno === 'branca' ? 'preta' : 'branca';

  if (verificarVitoria()) return;

  atualizarInfo();
  desenhar();

  //  agora é a vez da IA, agenda jogada
  if (turno === corIA) agendarIA();
}

// NOVO: função pura para aplicar um movimento em qualquer tabuleiro (usada pela IA também)
function aplicarMovimento(tab, r, c, mov) {
  tab[mov.r][mov.c] = tab[r][c];
  tab[r][c] = null;

  if (mov.captura) tab[mov.capturaR][mov.capturaC] = null;

  const peca = tab[mov.r][mov.c];
  if (peca.cor === 'branca' && mov.r === 0) peca.dama = true;
  if (peca.cor === 'preta' && mov.r === 7) peca.dama = true;
}

// ─── Verificação de vitória ───────────────────────────────────────────────────
function verificarVitoria() {
  let brancas = 0, pretas = 0;
  for (let r = 0; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      const p = tabuleiro[r][c];
      if (!p) continue;
      if (p.cor === 'branca') brancas++;
      else pretas++;
    }
  }

  // Verifica também se o jogador do turno atual não tem movimentos (derrota por bloqueio)
  const semMovimentos = !temMovimentosDisponiveis(turno);

  if (brancas === 0 || (turno === 'branca' && semMovimentos)) {
    // atualiza placar
    if (corIA === 'preta') {
      registrarPonto('ia');
    } else {
      registrarPonto('jogador');
    }
    exibirVitoria('Pretas');
    return true;
  }

  if (pretas === 0 || (turno === 'preta' && semMovimentos)) {
    if (corIA === 'branca') {
      registrarPonto('ia');
    } else {
      registrarPonto('jogador');
    }
    exibirVitoria('Brancas');
    return true;
  }

  return false;
}

// verifica se uma cor ainda tem movimentos disponíveis
function temMovimentosDisponiveis(cor) {
  for (let r = 0; r < TAMANHO; r++) {
    for (let c = 0; c < TAMANHO; c++) {
      const peca = tabuleiro[r][c];
      if (!peca || peca.cor !== cor) continue;
      if (calcularMovimentos(r, c).length > 0) return true;
    }
  }
  return false;
}

function exibirVitoria(vencedor) {
  desenhar();
  const foiJogador = (vencedor === 'Brancas' && corJogador === 'branca') ||
    (vencedor === 'Pretas' && corJogador === 'preta');
  const msg = foiJogador ? '🏆 Você venceu! Parabéns!' : '🤖 A IA venceu! Tente novamente.';
  setTimeout(() => {
    turnoEl.innerHTML = `<strong>${msg}</strong>`;
    alert(`${msg}`);
  }, 100);
}

//registra ponto no placar visual
function registrarPonto(quem) {
  if (quem === 'jogador') {
    pontosJogador++;
    document.getElementById('pts-jogador').textContent = pontosJogador;
  } else {
    pontosIA++;
    document.getElementById('pts-ia').textContent = pontosIA;
  }
}

function atualizarInfo() {
  const eVezDoJogador = turno === corJogador;
  const nome = eVezDoJogador ? '🧑 Você' : '🤖 IA';
  turnoEl.innerHTML = `Vez: <strong>${nome}</strong>`;
}

function dentro(r, c) {
  // Verifica se a linha (r) NÃO é menor que 0
  // e também é menor que o tamanho do tabuleiro
  // (ou seja, está dentro da altura do tabuleiro)
  return r >= 0 && r < TAMANHO &&
         // Verifica se a coluna (c) também está dentro do tabuleiro
         c >= 0 && c < TAMANHO;
}

//  agenda a jogada da IA com pequeno delay para parecer "natural"
function agendarIA() {
  aguardandoIA = true;
  desenhar();
  const delay = nivelIA === 1 ? 500 : nivelIA === 2 ? 700 : 1000;
  setTimeout(() => {
    executarJogadaIA();
    aguardandoIA = false;
  }, delay);
}

// executa a jogada retornada pelo módulo de IA (ia.js)
function executarJogadaIA() {
  const jogada = calcularJogadaIA(tabuleiro, corIA, nivelIA, calcularMovimentos, temCaptura, aplicarMovimento, dentro, TAMANHO);
  if (!jogada) return;

  let { r, c, mov } = jogada;
  aplicarMovimento(tabuleiro, r, c, mov);

  // Enquanto ainda for possível fazer uma captura (comer outra peça)
  //Enquanto der pra continuar comendo → continua
  //Se não der mais → para
  while (mov.captura) {
    // Procura todos os próximos movimentos possíveis a partir da posição atual
    // e filtra só os que também são capturas (ou seja, continuar comendo peças)
    const proxCapt = calcularMovimentos(mov.r, mov.c).filter(m => m.captura);

    // Se NÃO tiver mais capturas possíveis, para o loop (acabou a sequência)
    if (proxCapt.length === 0) break;

    // Escolhe um dos próximos movimentos de captura de forma aleatória
    // (como se a IA estivesse escolhendo "no sorteio")
    const proximo = proxCapt[Math.floor(Math.random() * proxCapt.length)];

    // Aplica o movimento escolhido no tabuleiro (move a peça e remove a capturada)
    aplicarMovimento(tabuleiro, mov.r, mov.c, proximo);

    // Atualiza o movimento atual para o novo movimento feito
    // Isso permite continuar a cadeia de capturas a partir da nova posição
    mov = proximo;
  }

  turno = turno === 'branca' ? 'preta' : 'branca';
  if (verificarVitoria()) return;
  atualizarInfo();
  desenhar();
}

// ─── Eventos de clique no tabuleiro ───────────────────────────────────────────
canvas.addEventListener('click', (e) => {
  //bloqueia cliques durante turno da IA
  if (aguardandoIA || turno !== corJogador) return;

  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const c = Math.floor(x / CELULA);
  const r = Math.floor(y / CELULA);
  const peca = tabuleiro[r][c];

  if (selecionado && movimentosValidos.some(m => m.r === r && m.c === c)) {
    mover(r, c);
    return;
  }

  if (peca && peca.cor === turno) {
    selecionado = { r, c };
    let movs = calcularMovimentos(r, c);
    if (temCaptura(turno)) movs = movs.filter(m => m.captura);
    movimentosValidos = movs;
    desenhar();
    return;
  }

  selecionado = null;
  movimentosValidos = [];
  desenhar();
});
// FIM script.js