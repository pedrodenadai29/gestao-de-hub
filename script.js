// ===========================
// STATE
// ===========================
// ===========================
// PERSIST / CACHE
// ===========================
function salvarCache() {
  try {
    const toSave = {
      setores: state.setores,
      setoresDia: state.setoresDia,
      registros: state.registros,
      fluxoErros: state.fluxoErros,
      horasErros: state.horasErros,
      lotesConferidos: state.lotesConferidos,
      log: state.log,
      usuarioAtivo: state.usuarioAtivo,
      fabricaAtiva: state.fabricaAtiva,
      lotesAcumulados: state.lotesAcumulados,
      diaAtivo: state.diaAtivo,
      dataCache: new Date().toISOString().slice(0,10),
    };
    localStorage.setItem('hub_state_' + (state.fabricaAtiva||'default').replace(/\s/g,'_'), JSON.stringify(toSave));
  } catch(e) {}
}
function carregarCache() {
  try {
    const raw = localStorage.getItem('hub_state_' + (state.fabricaAtiva||'default').replace(/\s/g,'_'));
    if (!raw) return false;
    const saved = JSON.parse(raw);
    const hoje = new Date().toISOString().slice(0,10);
    if (saved.dataCache !== hoje) return false; // diferente dia: ignora
    Object.assign(state.setores, saved.setores);
    if (saved.setoresDia) Object.assign(state.setoresDia, saved.setoresDia);
    state.registros = saved.registros || [];
    Object.assign(state.fluxoErros, saved.fluxoErros);
    state.horasErros = saved.horasErros && saved.horasErros.length === 24 ? saved.horasErros : Array(24).fill(0);
    state.lotesConferidos = saved.lotesConferidos || 0;
    state.log = saved.log || [];
    state.usuarioAtivo = saved.usuarioAtivo || '';
    state.fabricaAtiva = saved.fabricaAtiva || state.fabricaAtiva;
    state.lotesAcumulados = saved.lotesAcumulados || 0;
    state.diaAtivo = saved.diaAtivo || new Date().toISOString().slice(0,10);
    return true;
  } catch(e) { return false; }
}

const state = {
  setores: {
    corte:     { erros: 0, historico: Array(8).fill(0) },
    dobra:     { erros: 0, historico: Array(8).fill(0) },
    montagem:  { erros: 0, historico: Array(8).fill(0) },
    pintura:   { erros: 0, historico: Array(8).fill(0) },
  },
  // setoresDia: contadores do dia atual (resetado pela visão diária)
  setoresDia: {
    corte: 0, dobra: 0, montagem: 0, pintura: 0,
  },
  registros: [],
  fluxoErros: {
    'CORTE → HUB': 0,
    'CORTE → DOBRA → HUB': 0,
    'CORTE → PINTURA → HUB': 0,
    'CORTE → DOBRA → PINTURA → HUB': 0,
    'CORTE → MONTAGEM → HUB': 0,
    'CORTE → DOBRA → MONTAGEM → HUB': 0,
    'CORTE → MONTAGEM → PINTURA → HUB': 0,
    'CORTE → DOBRA → MONTAGEM → PINTURA → HUB': 0,
  },
  horasErros: Array(24).fill(0),
  lotesConferidos: 0,
  turnoInicio: new Date(),
  log: [],
  usuarioAtivo: '',
  fabricaAtiva: 'Mirassol I',
  lotesAcumulados: 0,
  diaAtivo: new Date().toISOString().slice(0,10),
};

// ===========================
// NAVIGATION
// ===========================
function navTo(view, el) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  if (el) el.classList.add('active');
  const titles = {
    dashboard: ['Visão Geral', 'Acompanhamento acumulado · registros e indicadores'],
    diario: ['Visão Diária', 'Acompanhamento do dia · registros e indicadores'],
    setores: ['Controle por Setor', 'Ajuste manual de contagem'],
    fluxo: ['Fluxo de Produção', 'Caminhos de processo até o HUB'],
    historico: ['Histórico de Erros', 'Todos os registros acumulados'],
    importar: ['Importar XLSX', 'Upload de dados'],
    log: ['Log de Atividade', 'Rastreio de todas as alterações'],
  };
  document.getElementById('headerTitle').textContent = titles[view][0];
  document.getElementById('headerSub').textContent = titles[view][1];
  if (view === 'fluxo') renderFluxo();
  if (view === 'dashboard') {
    renderFluxoHeatmap();
    lucide.createIcons();
  }
  if (view === 'setores') renderSetores();
  if (view === 'historico') renderTabela();
  if (view === 'diario') { renderDiario(); setTimeout(updateChartDiario, 50); }
  if (view === 'log') renderLog();
}

// ===========================
// MODAL
// ===========================
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    console.error('Modal não encontrado:', id);
    toast('Não foi possível abrir esta janela agora.', 'error');
    return;
  }
  modal.classList.add('open');
  if (id === 'modalAddErro') {
    const u = document.getElementById('modalUsuario');
    if (u && state.usuarioAtivo) u.value = state.usuarioAtivo;
  }
  if (id === 'modalLotes') {
    const l = document.getElementById('inputLotes');
    if (l) l.value = state.lotesConferidos || '';
  }
}

function closeModal(id) { document.getElementById(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});

// ESC fecha o modal aberto; ENTER confirma o botão primário
document.addEventListener('keydown', e => {
  const openModal = document.querySelector('.modal-overlay.open');
  if (!openModal) return;
  if (e.key === 'Escape') {
    openModal.classList.remove('open');
  } else if (e.key === 'Enter') {
    if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
    // Para modal de delete, o botão de confirmação é btn-danger
    const btn = openModal.querySelector('.btn-primary') 
         || openModal.querySelector('.btn-danger')
         || openModal.querySelector('button[onclick="executarResetDia()"]');
    if (btn) { e.preventDefault(); btn.click(); }
  }
});

function ativarEdicaoRapidaTablet() {
  ['modalQtdFisico', 'modalQtdSistemico', 'modalOP', 'modalObs'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;

    el.addEventListener('focus', () => {
      setTimeout(() => {
        try { el.select(); } catch(e) {}
      }, 50);
    });

    el.addEventListener('pointerup', () => {
      setTimeout(() => {
        try { el.select(); } catch(e) {}
      }, 50);
    });
  });
}

// ===========================
// TOAST
// ===========================
function toast(msg, type = 'info') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  const icons = { success: 'check-circle', error: 'alert-circle', info: 'info' };
  t.innerHTML = `<i data-lucide="${icons[type]}" width="16" height="16"></i><span>${msg}</span>`;
  document.getElementById('toastContainer').appendChild(t);
  lucide.createIcons({ elements: [t] });
  setTimeout(() => { t.style.animation = 'slideIn 0.3s reverse'; setTimeout(() => t.remove(), 300); }, 3500);
}

// ===========================
// REGISTRAR ERRO
// ===========================
function confirmarRegistro() {
  const setor = document.getElementById('modalSetor').value;
  const fisico = parseInt(document.getElementById('modalQtdFisico').value) || 0;
  const sistemico = parseInt(document.getElementById('modalQtdSistemico').value) || 0;
  const op = document.getElementById('modalOP').value || '—';
  const fluxo = document.getElementById('modalFluxo').value;
  const obs = document.getElementById('modalObs').value || '';

  const diff = Math.abs(fisico - sistemico);
  const severity = diff > 5 ? 'alto' : diff > 0 ? 'medio' : 'baixo';

  // Sempre contabiliza, com ou sem divergência
  state.setores[setor].erros++;
  state.setores[setor].historico.push(state.setores[setor].erros);
  state.setores[setor].historico.shift();
  state.setoresDia[setor] = (state.setoresDia[setor] || 0) + 1;
  if (fluxo && fluxo !== '—') {
    state.fluxoErros[fluxo] = (state.fluxoErros[fluxo] || 0) + 1;
  }
  const horaIdx = new Date().getHours();
  state.horasErros[horaIdx]++;

  const now = new Date();
  const data = now.toLocaleDateString('pt-BR');                                       // dd/mm/aaaa
  const hora = now.toLocaleTimeString('pt-BR', {                                      // hh:mm:ss
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  state.registros.unshift({
    id: state.registros.length + 1,
    data,
    hora,
    setor, fisico, sistemico, diff, fluxo, op, obs, severity,
    foto: _fotoBase64 || null,
  });

  // Se diaAtivo foi resetado, voltar para hoje ao registrar novo dado
  const _hoje = new Date().toISOString().slice(0, 10);
  if (state.diaAtivo !== _hoje) state.diaAtivo = _hoje;

  closeModal('modalAddErro');
  removerFoto();

  document.getElementById('modalQtdFisico').value = '';
  document.getElementById('modalQtdSistemico').value = '';
  document.getElementById('modalOP').value = '';
  document.getElementById('modalObs').value = '';

  atualizarKPIs(true);
  atualizarFluxoVisual();
  updateCharts();
  renderSetores();
  renderTabela();
  atualizarBadges();
  renderFluxo();

  document.getElementById('lastUpdate').textContent = 'Atualizado agora';
  salvarCache();
  renderDiario();
  updateChartDiario();
  adicionarLog('inserir', state.usuarioAtivo || 'sistema', `Ordem de Produção: ${op} · Setor: ${setor.toUpperCase()} · Diferença: ${diff} · Fluxo: ${fluxo}`);
  toast(diff > 0 ? `Erro registrado em ${setor.toUpperCase()} (Δ ${diff} pç)` : 'Registro sem divergência salvo.', diff > 0 ? 'error' : 'success');
}

// ===========================
// LOG DE AUDITORIA
// ===========================
function adicionarLog(tipo, usuario, descricao) {
  const now = new Date();
  state.log.unshift({
    id: state.log.length + 1,
    ts: now.toLocaleString('pt-BR'),
    tipo,
    usuario: usuario || state.usuarioAtivo || 'sistema',
    descricao,
  });
  if (state.log.length > 200) state.log.pop(); // manter máx 200 entradas
  salvarCache();
  const logView = document.getElementById('view-log');
  if (logView && logView.classList.contains('active')) renderLog();
}

function renderLog() {
  const tbody = document.getElementById('logCorpo');
  if (!tbody) return;
  const fTipo = document.getElementById('filterLogTipo')?.value;
  let logs = fTipo ? state.log.filter(l => l.tipo === fTipo) : state.log;

  if (logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:var(--space-8);color:var(--color-text-faint)">Nenhuma atividade registrada.</td></tr>`;
    return;
  }

  const tipoColor = { inserir:'var(--color-primary)', deletar:'var(--color-error)', importar:'var(--color-success)', resetar:'var(--color-warning)', lotes:'var(--color-teal)', ajuste:'var(--color-orange)' };
  const tipoBg   = { inserir:'var(--color-primary-highlight)', deletar:'var(--color-error-highlight)', importar:'var(--color-success-highlight)', resetar:'var(--color-warning-highlight)', lotes:'var(--color-teal-highlight)', ajuste:'var(--color-orange-highlight)' };

  tbody.innerHTML = logs.map((l, i) => `<tr>
    <td class="col-num">${logs.length - i}</td>
    <td style="white-space:nowrap;font-family:var(--font-mono);font-size:0.7rem;color:var(--color-text-faint)">${l.ts}</td>
    <td style="white-space:nowrap"><span style="display:inline-block;padding:2px 8px;border-radius:var(--radius-full);font-size:0.65rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;background:${tipoBg[l.tipo] || 'var(--color-surface-offset)'};color:${tipoColor[l.tipo] || 'var(--color-text-muted)'}">${l.tipo}</span></td>
    <td style="white-space:nowrap;font-weight:600;font-size:var(--text-xs)">${l.usuario}</td>
    <td style="color:var(--color-text-muted);font-size:var(--text-xs)">${l.descricao}</td>
    <td style="font-size:0.68rem;color:var(--color-text-faint);white-space:nowrap">${state.fabricaAtiva}</td>
  </tr>`).join('');
}

// ===========================
// LOTES CONFERIDOS
// ===========================
function salvarLotes() {
  const v = parseInt(document.getElementById('inputLotes').value) || 0;
  const anterior = state.lotesConferidos || 0;
  state.lotesConferidos = v;
  // acumular diferença no total geral (evita contar dobrado se editar)
  state.lotesAcumulados = Math.max(0, (state.lotesAcumulados || 0) - anterior + v);
  closeModal('modalLotes');
  atualizarKPIs();
  renderDiario();
  updateChartDiario();
  adicionarLog('lotes', state.usuarioAtivo || 'sistema', `Lotes conferidos do dia: ${v} (acumulado: ${state.lotesAcumulados})`);
  toast(`Lotes conferidos: ${v}`, 'success');
}

// ===========================
// KPIs
// ===========================
function atualizarKPIs(animate=false) {
  const { corte, dobra, montagem, pintura } = state.setores;
  const total = corte.erros + dobra.erros + montagem.erros + pintura.erros;
  const totalErros = corte.erros + dobra.erros + montagem.erros + pintura.erros;
  // Taxa Geral usa lotesAcumulados (soma de todos os dias)
  const base = (state.lotesAcumulados || 0) > 0 ? state.lotesAcumulados : 0;
  const taxa = base > 0 ? (totalErros / base * 100).toFixed(1) + '%' : '-';

  animNum('kpiTotal',    total);
  animNum('kpiCorte',    corte.erros);
  animNum('kpiDobra',    dobra.erros);
  animNum('kpiMontagem', montagem.erros);
  animNum('kpiPintura',  pintura.erros);
  document.getElementById('kpiTaxa').textContent = taxa;
  const kpiLotesEl = document.getElementById('kpiLotes'); if (kpiLotesEl) kpiLotesEl.textContent = state.lotesAcumulados || state.lotesConferidos;
  // kpiDRegistros agora exibe lotes conferidos (mesclado)
  const kpiDRegEl = document.getElementById('kpiDRegistros'); if (kpiDRegEl) kpiDRegEl.textContent = state.lotesConferidos;
  const kpiBase = document.getElementById('kpiTaxaBase');
  if (kpiBase) kpiBase.textContent = (state.lotesAcumulados||0) > 0
    ? 'de ' + state.lotesAcumulados + ' lotes conferidos'
    : 'lotes não definidos';
  salvarCache();

  const totalEl = document.getElementById('kpiTotal');
  totalEl.style.color = total === 0 ? 'var(--color-success)' : total > 5 ? 'var(--color-error)' : 'var(--color-warning)';
}

function animNum(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = val;
}

// ===========================
// FLUXO VISUAL
// ===========================
function atualizarFluxoVisual() {
  ['corte','dobra','montagem','pintura'].forEach(s => {
    const count = state.setores[s].erros;
    const cap = s.charAt(0).toUpperCase() + s.slice(1);
    const el = document.getElementById('node' + cap + 'Count');
    if (!el) return;
    el.textContent = count;
    el.style.display = count > 0 ? 'flex' : 'none';
    const node = document.getElementById('node' + cap);
    if (node) {
      node.classList.toggle('has-error', count > 0);
      if (count > 0) { node.classList.add('error-node'); setTimeout(() => node.classList.remove('error-node'), 600); }
    }
  });
}

function renderFluxo() {
  const fluxos = [
    { path: 'CORTE → HUB', steps: ['corte','hub'] },
    { path: 'CORTE → DOBRA → HUB', steps: ['corte','dobra','hub'] },
    { path: 'CORTE → PINTURA → HUB', steps: ['corte','pintura','hub'] },
    { path: 'CORTE → DOBRA → PINTURA → HUB', steps: ['corte','dobra','pintura','hub'] },
    { path: 'CORTE → MONTAGEM → HUB', steps: ['corte','montagem','hub'] },
    { path: 'CORTE → DOBRA → MONTAGEM → HUB', steps: ['corte','dobra','montagem','hub'] },
    { path: 'CORTE → MONTAGEM → PINTURA → HUB', steps: ['corte','montagem','pintura','hub'] },
    { path: 'CORTE → DOBRA → MONTAGEM → PINTURA → HUB', steps: ['corte','dobra','montagem','pintura','hub'] },
  ];
  const container = document.getElementById('flowPaths');
  container.innerHTML = fluxos.map(f => {
    const erros = state.fluxoErros[f.path] || 0;
    const stepsHtml = f.steps.map((s,i) =>
      `<span class="flow-step ${s}">${s.toUpperCase()}</span>${i < f.steps.length-1 ? '<span class="flow-arrow">›</span>' : ''}`
    ).join('');
    const badge = erros > 0
      ? `<span style="color:var(--color-error); font-weight:700;">${erros} erro${erros>1?'s':''}</span>`
      : `<span style="color:var(--color-success);">✓ Sem erros</span>`;
    return `<div class="flow-path">${stepsHtml}<div class="flow-erros-tag">${badge}</div></div>`;
  }).join('');
}

// ===========================
// SETOR CARDS
// ===========================
function renderSetores() {
  const setores = [
    { key: 'corte',    label: 'CORTE',    icon: 'scissors',     desc: 'Seção de corte de chapa' },
    { key: 'dobra',    label: 'DOBRA',    icon: 'chevrons-right', desc: 'Prensas e dobras' },
    { key: 'montagem', label: 'MONTAGEM', icon: 'wrench',        desc: 'Linha de montagem' },
    { key: 'pintura',  label: 'PINTURA',  icon: 'brush',         desc: 'Cabine de pintura' },
  ];
  const container = document.getElementById('setoresGrid');
  container.innerHTML = setores.map(s => {
    const d = state.setores[s.key];
    const status = d.erros === 0 ? 'ok' : d.erros > 3 ? 'alerta' : 'atencao';
    const statusLabel = d.erros === 0 ? 'OK' : d.erros > 3 ? 'CRÍTICO' : 'ATENÇÃO';
    const colorClass = d.erros === 0 ? 'zero' : d.erros > 3 ? 'high' : 'low';
    const maxH = Math.max(...d.historico, 1);
    const sparks = d.historico.map((v,i) => {
      const pct = (v / maxH * 100);
      const cls = i === d.historico.length - 1 && v > 0 ? 'highlight' : v > 0 ? 'active' : '';
      return `<div class="spark-bar ${cls}" style="height:${Math.max(4, pct)}%"></div>`;
    }).join('');
    return `
    <div class="setor-card ${status}">
      <div class="setor-header">
        <div style="display:flex;align-items:center;gap:var(--space-3);">
          <div class="setor-icon-wrap ${s.key}"><i data-lucide="${s.icon}" width="20" height="20"></i></div>
          <div>
            <div class="setor-name">${s.label}</div>
            <div class="setor-sublabel">${s.desc}</div>
          </div>
        </div>
        <span class="setor-status-badge ${status}">${statusLabel}</span>
      </div>
      <div class="setor-erros-display">
        <span class="erros-count ${colorClass}" id="setor-count-${s.key}">${d.erros}</span>
        <span class="erros-unit">erros no turno</span>
      </div>
      <div class="setor-controls">
        <button class="btn-count minus" onclick="ajustarErro('${s.key}', -1)" title="Remover 1 erro">−</button>
        <button class="btn-count" onclick="incrementarSetorRapido('${s.key}')" title="Registro rápido">+</button>
        <span style="flex:1;font-size:var(--text-xs);color:var(--color-text-muted);text-align:center;">Ajuste Manual</span>
        <button class="btn-reset" onclick="resetarSetor('${s.key}')">Zerar</button>
      </div>
      <div class="setor-sparkline">${sparks}</div>
      <div class="setor-footer">
        <div class="setor-last-update">
          <i data-lucide="clock" width="12" height="12"></i>
          ${d.erros > 0 ? 'Último erro: agora' : 'Sem erros registrados'}
        </div>
        <button class="btn" style="font-size:var(--text-xs);padding:2px 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);" onclick="openModal('modalAddErro');document.getElementById('modalSetor').value='${s.key}'">
          + Detalhar
        </button>
      </div>
    </div>`;
  }).join('');
  lucide.createIcons();
}

function incrementarSetorRapido(setor) {
  state.setores[setor].erros++;
  state.setores[setor].historico.push(state.setores[setor].erros);
  state.setores[setor].historico.shift();
  state.setoresDia[setor] = (state.setoresDia[setor] || 0) + 1;

  const horaIdx = new Date().getHours();
  state.horasErros[horaIdx]++;

  const now = new Date();
  state.registros.unshift({
    id: state.registros.length + 1,
    hora: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    data: now.toLocaleDateString('pt-BR'),
    setor,
    fisico:    0,
    sistemico: 0,
    diff:      0,
    fluxo:     '—',
    op:        '—',
    obs:       'Registro rápido',
    severity:  'baixo',
  });

  const _hoje = new Date().toLocaleDateString('pt-BR');
  if (state.diaAtivo !== _hoje) state.diaAtivo = _hoje;

  atualizarKPIs();
  atualizarFluxoVisual();
  updateCharts();
  atualizarBadges();
  renderSetores();
  renderTabela();
  salvarCache();
  renderDiario();
  updateChartDiario();
  adicionarLog('inserir', state.usuarioAtivo || 'sistema', `Registro rápido · ${setor.toUpperCase()}`);
  toast(`Erro rápido registrado em ${setor.toUpperCase()}.`, 'success');
  renderFluxo();
}

function ajustarErro(setor, delta) {
  const d = state.setores[setor];

  if (delta < 0) {
    abrirSeletorRemocaoRapida(setor);
    return;
  }

  // delta > 0: incremento direto
  d.erros = Math.max(0, d.erros + delta);
  d.historico.push(d.erros);
  d.historico.shift();
  state.setoresDia[setor] = (state.setoresDia[setor] || 0) + 1;
  const hi = new Date().getHours();
  state.horasErros[hi]++;
  adicionarLog('ajuste', state.usuarioAtivo || 'sistema',
    `Ajuste manual +${delta} em ${setor.toUpperCase()} · total: ${d.erros}`);
  atualizarKPIs(); atualizarFluxoVisual(); updateCharts();
  atualizarBadges(); renderSetores(); renderTabela(); renderDiario(); updateChartDiario(); salvarCache();
  toast(`${setor.toUpperCase()}: ${d.erros} erro${d.erros !== 1 ? 's' : ''}`,
    d.erros >= 3 ? 'error' : d.erros === 0 ? 'info' : 'success');
  renderFluxo();  
}

function abrirSeletorRemocaoRapida(setor) {
  // Filtra registros do setor de hoje, do mais recente ao mais antigo
  const hoje = new Date().toLocaleDateString('pt-BR');
  const candidatos = state.registros
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => r.setor === setor && r.data === hoje);

  if (candidatos.length === 0) {
    // Nenhum registro hoje: apenas decrementa o contador sem remover linha
    const d = state.setores[setor];
    d.erros = Math.max(0, d.erros - 1);
    d.historico.push(d.erros);
    d.historico.shift();
    state.setoresDia[setor] = Math.max(0, (state.setoresDia[setor] || 0) - 1);
    adicionarLog('ajuste', state.usuarioAtivo || 'sistema',
      `Ajuste manual -1 em ${setor.toUpperCase()} (sem registro vinculado) · total: ${d.erros}`);
    atualizarKPIs(); atualizarFluxoVisual(); updateCharts();
    atualizarBadges(); renderSetores(); renderDiario(); updateChartDiario(); salvarCache();
    toast(`${setor.toUpperCase()}: contador ajustado para ${d.erros}.`, 'info');
    return;
  }

  // Monta a lista de opções no modal
  const lista = document.getElementById('seletorRemocaoLista');
  const titulo = document.getElementById('seletorRemocaoTitulo');
  if (!lista || !titulo) {
    toast('Modal de seleção não encontrado.', 'error');
    return;
  }

  titulo.textContent = `Remover registro — ${setor.toUpperCase()}`;

  lista.innerHTML = candidatos.map(({ r, idx }) => `
    <div class="remocao-item" onclick="confirmarRemocaoRapida(${idx})">
      <div class="remocao-item-hora">${r.hora}</div>
      <div class="remocao-item-info">
        <span class="remocao-item-obs">${r.obs || 'Sem observação'}</span>
        <span class="remocao-item-op">OP: ${r.op || '—'} · Δ ${r.diff}</span>
      </div>
      <div class="remocao-item-badge severity-${r.severity}">${r.severity}</div>
    </div>
  `).join('');

  openModal('modalSeletorRemocao');
}

function confirmarRemocaoRapida(idx) {
  const reg = state.registros[idx];
  if (!reg) return;

  // Decrementa contadores
  state.setores[reg.setor].erros = Math.max(0, state.setores[reg.setor].erros - 1);
  state.setores[reg.setor].historico.push(state.setores[reg.setor].erros);
  state.setores[reg.setor].historico.shift();
  state.setoresDia[reg.setor] = Math.max(0, (state.setoresDia[reg.setor] || 0) - 1);

  if (reg.diff > 0 && state.fluxoErros[reg.fluxo] !== undefined) {
    state.fluxoErros[reg.fluxo] = Math.max(0, state.fluxoErros[reg.fluxo] - 1);
  }

  adicionarLog('deletar', state.usuarioAtivo || 'sistema',
    `Registro #${reg.id} removido via seletor · ${reg.setor.toUpperCase()} · ${reg.hora} · obs: ${reg.obs}`);

  // Remove o registro do array
  state.registros.splice(idx, 1);

  closeModal('modalSeletorRemocao');
  salvarCache();
  atualizarKPIs(); atualizarFluxoVisual(); updateCharts();
  atualizarBadges(); renderSetores(); renderTabela(); renderDiario(); updateChartDiario();
  toast(`Registro de ${reg.setor.toUpperCase()} (${reg.hora}) removido.`, 'info');
  renderFluxo();
}

function resetarSetor(setor) {
  document.getElementById('zerarSetorNome').textContent = setor.toUpperCase();

  // Limpa estado anterior do campo
  const input = document.getElementById('zerarResponsavel');
  const erro  = document.getElementById('zerarResponsavelErro');
  const btn   = document.getElementById('btnConfirmarZerar');

  input.value = state.usuarioAtivo || '';
  input.style.borderColor = '';
  erro.style.display = 'none';

  // Botão começa desabilitado — só habilita com nome preenchido
  btn.disabled = input.value.trim() === '';
  btn.style.opacity = input.value.trim() ? '1' : '0.45';
  btn.style.cursor  = input.value.trim() ? 'pointer' : 'not-allowed';

  // Habilita o botão conforme o usuário digita
  input.oninput = () => {
    const preenchido = input.value.trim().length > 0;
    btn.disabled      = !preenchido;
    btn.style.opacity = preenchido ? '1' : '0.45';
    btn.style.cursor  = preenchido ? 'pointer' : 'not-allowed';
    if (preenchido) {
      input.style.borderColor = '';
      erro.style.display = 'none';
    }
  };

  btn.onclick = () => executarResetarSetor(setor);

  openModal('modalConfirmarZerar');
  lucide.createIcons();
  setTimeout(() => input.focus(), 150);
}

function fecharModalZerar() {
  closeModal('modalConfirmarZerar');
  // Limpa o campo ao fechar
  document.getElementById('zerarResponsavel').value = '';
  document.getElementById('zerarResponsavelErro').style.display = 'none';
}

function executarResetarSetor(setor) {
  const input = document.getElementById('zerarResponsavel');
  const erro = document.getElementById('zerarResponsavelErro');
  const responsavel = input.value.trim();

  if (!responsavel) {
    input.style.borderColor = 'var(--color-error)';
    erro.style.display = 'block';
    input.focus();
    return;
  }

  const hoje = new Date().toLocaleDateString('pt-BR');

  // Remove registros do setor no dia atual de state.registros
  const antes = state.registros.length;
  state.registros = state.registros.filter(r => !(r.setor === setor && r.data === hoje));
  const removidos = antes - state.registros.length;

  // Zera contadores do setor
  state.setores[setor].erros = 0;
  state.setores[setor].historico = Array(8).fill(0);
  state.setoresDia[setor] = 0;

  fecharModalZerar();
  salvarCache();
  atualizarKPIs(); atualizarFluxoVisual(); updateCharts();
  atualizarBadges(); renderSetores(); renderTabela(); renderDiario(); updateChartDiario();
  adicionarLog('zerar', responsavel,
    `Setor ${setor.toUpperCase()} zerado por ${responsavel} · ${removidos} registro(s) removido(s) do dia`);
  toast(`${setor.toUpperCase()} zerado por ${responsavel}. ${removidos} registro(s) removido(s).`, 'success');
}

function resetarTudo() {
  Object.keys(state.setores).forEach(s => {
    state.setores[s].erros = 0;
    state.setores[s].historico = Array(8).fill(0);
  });
  Object.keys(state.fluxoErros).forEach(k => state.fluxoErros[k] = 0);
  state.horasErros = Array(24).fill(0);
  state.registros = [];
  atualizarKPIs();
  atualizarFluxoVisual();
  updateCharts();
  renderSetores();
  renderTabela();
  atualizarBadges();
  toast('Turno resetado com sucesso.', 'success');
}

// ===========================
// TABELA
// ===========================
function renderTabela() {
  const fSetor = document.getElementById('filterSetor')?.value || '';
  const fFluxo = document.getElementById('filterFluxo')?.value || '';
  const fOp = document.getElementById('filterOp')?.value.trim() || '';
  const fSeverity = document.getElementById('filterSeverity')?.value || '';

  let regs = state.registros;

  if (fSetor) regs = regs.filter(r => r.setor === fSetor);
  if (fFluxo) regs = regs.filter(r => r.fluxo === fFluxo);
  if (fOp) regs = regs.filter(r => String(r.op || '').includes(fOp));
  if (fSeverity) regs = regs.filter(r => r.severity === fSeverity);

  const tbody = document.getElementById('tabelaCorpo');
  const vazio = document.getElementById('tabelaVazio');
  if (!tbody) return;

  if (regs.length === 0) {
    tbody.innerHTML = '';
    if (vazio) vazio.style.display = 'flex';
    return;
  }

  if (vazio) vazio.style.display = 'none';

  tbody.innerHTML = regs.map((r, i) => {
    const dataHora = (r.data && r.hora)
      ? `${r.data} ${r.hora}`
      : (r.hora || '—');

    const fotoCell = r.foto
      ? `<img
            src="${r.foto}"
            alt="Foto OP ${r.op}"
            style="
              width:44px; height:44px;
              object-fit:cover;
              border-radius:var(--radius-sm);
              border:1px solid var(--color-border);
              cursor:zoom-in;
              display:block;
            "
            onclick="abrirFotoModal('${r.id}')"
            title="Ver foto do lote"
          >`
      : `<span style="color:var(--color-text-faint); font-size:var(--text-xs);">—</span>`;

    return `
      <tr>
        <td style="color:var(--color-text-faint); font-family:var(--font-mono)">${String(r.id).padStart(3,'0')}</td>
        <td style="font-family:var(--font-mono)">${dataHora}</td>
        <td><span class="setor-pill ${r.setor}">${r.setor.toUpperCase()}</span></td>
        <td style="color:var(--color-text-muted); font-size:0.7rem;">${r.fluxo}</td>
        <td style="font-family:var(--font-mono); font-size:var(--text-xs);">${r.op}</td>
        <td style="font-family:var(--font-mono); font-weight:600;">${r.fisico}</td>
        <td style="font-family:var(--font-mono); font-weight:600;">${r.sistemico}</td>
        <td style="font-family:var(--font-mono); font-weight:700; color:${r.diff > 0 ? 'var(--color-error)' : 'var(--color-success)'};">${r.diff > 0 ? '-' + r.diff : '0'}</td>
        <td><span class="severity-pill ${r.severity}">${r.severity}</span></td>
        <td class="obs-cell" data-obs="${r.obs || ''}">${r.obs || '—'}</td>
        <td style="text-align:center;">${fotoCell}</td>
        <td style="white-space:nowrap;">
          <button class="btn-icon" onclick="abrirEditarRegistro(${i})" style="width:28px;height:28px;" title="Editar">
            <i data-lucide="pencil" width="14" height="14" style="color:var(--color-primary)"></i>
          </button>
          <button class="btn-icon" onclick="removerRegistro(${i})" style="width:28px;height:28px;" title="Remover">
            <i data-lucide="trash-2" width="14" height="14" style="color:var(--color-error)"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  lucide.createIcons();
}

function removerRegistro(idx) {
  const reg = state.registros[idx];
  if (!reg) return;
  // abrir modal de confirmação de deleção
  state.pendingDeleteIdx = idx;
  document.getElementById('deleteRegInfo').textContent =
    `#${reg.id} · ${reg.setor.toUpperCase()} · OP: ${reg.op} · Δ ${reg.diff}`;
  document.getElementById('deleteNomeInput').value = '';
  document.getElementById('deleteNomeErr').style.display = 'none';
  openModal('modalDeleteConfirm');
}

function confirmarDelete() {
  const nome = document.getElementById('deleteNomeInput').value.trim();
  if (!nome) { document.getElementById('deleteNomeErr').style.display = 'block'; return; }
  document.getElementById('deleteNomeErr').style.display = 'none';
  closeModal('modalDeleteConfirm');

  const idx = state.pendingDeleteIdx;
  const reg = state.registros[idx];
  if (!reg) return;

  // Reverte contadores — independente de diff
  state.setores[reg.setor].erros = Math.max(0, state.setores[reg.setor].erros - 1);
  state.setores[reg.setor].historico.push(state.setores[reg.setor].erros);
  state.setores[reg.setor].historico.shift();
  state.setoresDia[reg.setor] = Math.max(0, (state.setoresDia[reg.setor] || 0) - 1);

  if (reg.fluxo && state.fluxoErros[reg.fluxo] !== undefined) {
    state.fluxoErros[reg.fluxo] = Math.max(0, state.fluxoErros[reg.fluxo] - 1);
  }

  adicionarLog('deletar', nome,
    `Registro #${reg.id} removido · ${reg.setor.toUpperCase()} · OP: ${reg.op} · Δ ${reg.diff}`);

  state.registros.splice(idx, 1);

  // Atualiza tudo imediatamente — sem precisar trocar de aba ou recarregar
  salvarCache();
  atualizarKPIs(); atualizarFluxoVisual(); updateCharts();
  atualizarBadges(); renderSetores(); renderTabela(); renderDiario(); updateChartDiario();
  toast(`Registro removido por ${nome}.`, 'info');
  renderFluxo();
}

// ===========================
// BADGES NAV
// ===========================
function atualizarBadges() {
  const total = state.setores.corte.erros + state.setores.dobra.erros + state.setores.montagem.erros + state.setores.pintura.erros;
  const b = document.getElementById('badgeSetores');
  b.textContent = total;
  b.style.display = total > 0 ? 'flex' : 'none';

  const bH = document.getElementById('badgeHistorico');
  bH.textContent = state.registros.length;
  bH.style.display = state.registros.length > 0 ? 'flex' : 'none';
}

// ===========================
// CHARTS
// ===========================
let chartSetores, chartHoras;

function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
    textColor: isDark ? '#8b949e' : '#6b7280',
    bg: isDark ? '#161b22' : '#ffffff',
  };
}

function initCharts() {
  const { gridColor, textColor } = getChartColors();
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 11;

  const sharedOpts = (title) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'var(--color-surface)',
        titleColor: textColor,
        bodyColor: textColor,
        borderColor: 'var(--color-border)',
        borderWidth: 1,
        padding: 10,
      }
    },
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: textColor } },
      y: { grid: { color: gridColor }, ticks: { color: textColor }, beginAtZero: true },
    }
  });

  // Chart 1: Setores
  chartSetores = new Chart(document.getElementById('chartSetores'), {
    type: 'bar',
    data: {
      labels: ['CORTE', 'DOBRA', 'MONTAGEM', 'PINTURA'],
      datasets: [{
        data: [0, 0, 0, 0],
        backgroundColor: ['rgba(59,130,246,0.8)', 'rgba(251,146,60,0.8)', 'rgba(34,197,94,0.8)', 'rgba(167,139,250,0.8)'],
        borderColor: ['rgb(59,130,246)', 'rgb(251,146,60)', 'rgb(34,197,94)', 'rgb(167,139,250)'],
        borderWidth: 2,
        borderRadius: 6,
      }]
    },
    options: { ...sharedOpts('Erros por Setor') }
  });

  // Chart 2: Por hora
  const horaLabels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2,'0')}h`);
  chartHoras = new Chart(document.getElementById('chartHoras'), {
    type: 'line',
    data: {
      labels: horaLabels,
      datasets: [{
        data: Array(24).fill(0),
        borderColor: 'rgb(59,130,246)',
        backgroundColor: 'rgba(59,130,246,0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: 'rgb(59,130,246)',
      }]
    },
    options: { ...sharedOpts('Evolução por Hora') }
  });

  // Chart 3: substituído por fluxoHeatmap HTML
}

function renderFluxoLegenda() {
  const legEl = document.getElementById('fluxoLegenda');
  if (!legEl) return;
  const mapa = [
    { sigla:'C',  nome:'CORTE',    cor:'var(--color-primary)' },
    { sigla:'D',  nome:'DOBRA',    cor:'var(--color-orange)' },
    { sigla:'M',  nome:'MONTAGEM', cor:'var(--color-success)' },
    { sigla:'P',  nome:'PINTURA',  cor:'var(--color-purple)' },
    { sigla:'H',  nome:'HUB',      cor:'var(--color-teal)' },
  ];
  legEl.innerHTML = mapa.map(m =>
    `<span style="display:inline-flex;align-items:center;gap:4px;font-size:0.7rem;font-weight:700;">
      <span style="width:18px;height:18px;border-radius:4px;background:${m.cor};display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:0.6rem;font-weight:800;">${m.sigla}</span>
      ${m.nome}
    </span>`
  ).join('');
}

let chartDiarioPizza = null;
const CORES_SETOR = {
  corte:    { bg: 'rgba(59,130,246,0.9)',   border: 'rgb(59,130,246)',   label: 'CORTE'    },
  dobra:    { bg: 'rgba(251,146,60,0.9)',   border: 'rgb(251,146,60)',   label: 'DOBRA'    },
  montagem: { bg: 'rgba(34,197,94,0.9)',    border: 'rgb(34,197,94)',    label: 'MONTAGEM' },
  pintura:  { bg: 'rgba(167,139,250,0.9)',  border: 'rgb(167,139,250)',  label: 'PINTURA'  },
};

function initChartDiario() {
  const el = document.getElementById('chartDiarioPizza');
  if (!el) return;
  const { gridColor, textColor } = getChartColors();
  chartDiarioPizza = new Chart(el, {
    type: 'polarArea',
    data: {
      labels: ['CORTE', 'DOBRA', 'MONTAGEM', 'PINTURA'],
      datasets: [{
        data: [0, 0, 0, 0],
        backgroundColor: [
          'rgba(59,130,246,0.75)',
          'rgba(251,146,60,0.75)',
          'rgba(34,197,94,0.75)',
          'rgba(167,139,250,0.75)'
        ],
        borderColor: [
          'rgb(59,130,246)',
          'rgb(251,146,60)',
          'rgb(34,197,94)',
          'rgb(167,139,250)'
        ],
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: {
            color: textColor,
            font: { size: 11, weight: '700' },
            padding: 12,
            boxWidth: 12,
            boxHeight: 12,
          }
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.raw} erro${ctx.raw !== 1 ? 's' : ''}`
          }
        }
      },
      scales: {
        r: {
          ticks: {
            display: false,
          },
          grid: { color: gridColor },
          beginAtZero: true,
        }
      }
    }
  });
}

function updateChartDiario() {
  const elWrap  = document.getElementById('chartDiarioWrap');
  const elVazio = document.getElementById('chartDiarioVazio');

  const setores = ['corte', 'dobra', 'montagem', 'pintura'];
  const d = setores.map(s => state.setoresDia[s] || 0);
  const total = d.reduce((a, b) => a + b, 0);

  if (elWrap)  elWrap.style.display  = total > 0 ? 'block' : 'none';
  if (elVazio) elVazio.style.display = total > 0 ? 'none'  : 'flex';

  if (total > 0 && !chartDiarioPizza) initChartDiario();

  if (chartDiarioPizza) {
    chartDiarioPizza.data.datasets[0].data = d;
    chartDiarioPizza.update('none');
  }
}

function renderFluxoHeatmap() {
  const container = document.getElementById('fluxoHeatmap');
  if (!container) {
    console.error('[HUB] renderFluxoHeatmap: elemento #fluxoHeatmap NAO encontrado no DOM');
    return;
  }

  const ARR = ' → ';
  const fluxos = [
    { key: 'CORTE' + ARR + 'HUB',                                                    steps: [['C','primary']] },
    { key: 'CORTE' + ARR + 'DOBRA' + ARR + 'HUB',                                    steps: [['C','primary'],['D','orange']] },
    { key: 'CORTE' + ARR + 'PINTURA' + ARR + 'HUB',                                  steps: [['C','primary'],['P','purple']] },
    { key: 'CORTE' + ARR + 'DOBRA' + ARR + 'PINTURA' + ARR + 'HUB',                  steps: [['C','primary'],['D','orange'],['P','purple']] },
    { key: 'CORTE' + ARR + 'MONTAGEM' + ARR + 'HUB',                                 steps: [['C','primary'],['M','success']] },
    { key: 'CORTE' + ARR + 'DOBRA' + ARR + 'MONTAGEM' + ARR + 'HUB',                 steps: [['C','primary'],['D','orange'],['M','success']] },
    { key: 'CORTE' + ARR + 'MONTAGEM' + ARR + 'PINTURA' + ARR + 'HUB',               steps: [['C','primary'],['M','success'],['P','purple']] },
    { key: 'CORTE' + ARR + 'DOBRA' + ARR + 'MONTAGEM' + ARR + 'PINTURA' + ARR + 'HUB', steps: [['C','primary'],['D','orange'],['M','success'],['P','purple']] },
  ];

  const colorMap = {
    primary: { bg: 'rgba(59,130,246,0.9)',  text: '#fff' },
    orange:  { bg: 'rgba(251,146,60,0.9)',  text: '#fff' },
    success: { bg: 'rgba(34,197,94,0.9)',   text: '#fff' },
    purple:  { bg: 'rgba(167,139,250,0.9)', text: '#fff' },
  };

  const vals   = fluxos.map(f => state.fluxoErros[f.key] || 0);
  const maxVal = Math.max(...vals, 1);
  const stateKey0 = Object.keys(state.fluxoErros)[0] || '';
  container.style.display = 'flex';

  container.innerHTML = fluxos.map((f, i) => {
    const v        = vals[i];
    const pct      = Math.round((v / maxVal) * 100);
    const barColor = v === 0 ? 'var(--color-surface-dynamic)' : v >= 5 ? 'var(--color-error)' : 'var(--color-warning)';
    const numColor = v === 0 ? 'var(--color-text-faint)'      : v >= 5 ? 'var(--color-error)' : 'var(--color-warning)';

    const pills = f.steps.map((s, si) => {
      const c = colorMap[s[1]];
      const arrow = si < f.steps.length - 1 ? '<span style="color:var(--color-text-faint);font-size:0.9rem;margin:0 2px;">\u203a</span>' : '';
      return '<span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;background:' + c.bg + ';color:' + c.text + ';font-size:0.62rem;font-weight:800;">' + s[0] + '</span>' + arrow;
    }).join('');

    const hub = '<span style="color:var(--color-text-faint);font-size:0.9rem;margin:0 2px;">\u203a</span>'
      + '<span style="display:inline-flex;align-items:center;padding:0 8px;height:22px;border-radius:5px;background:var(--color-surface-offset);border:1px solid var(--color-border);color:var(--color-teal);font-size:0.62rem;font-weight:800;">HUB</span>';

    return '<div style="display:flex;align-items:center;gap:12px;padding:6px 10px;border-radius:8px;background:var(--color-surface-offset);border:1px solid var(--color-border);transition:border-color 0.2s;" onmouseover="this.style.borderColor=\'var(--color-primary)\'" onmouseout="this.style.borderColor=\'var(--color-border)\'">'
      + '<div style="display:flex;align-items:center;flex-shrink:0;min-width:170px;">' + pills + hub + '</div>'
      + '<div style="flex:1;display:flex;align-items:center;gap:8px;">'
      + '<div style="flex:1;height:7px;background:var(--color-surface-dynamic);border-radius:999px;overflow:hidden;">'
      + '<div style="height:100%;width:' + pct + '%;background:' + barColor + ';border-radius:999px;transition:width 0.5s ease;"></div>'
      + '</div>'
      + '<span style="font-family:var(--font-mono);font-size:0.72rem;font-weight:800;color:' + numColor + ';min-width:20px;text-align:right;">' + v + '</span>'
      + '</div>'
      + '</div>';
  }).join('');
}

function updateCharts() {
  if (!chartSetores) return;

  // Setores
  chartSetores.data.datasets[0].data = [
    state.setores.corte.erros,
    state.setores.dobra.erros,
    state.setores.montagem.erros,
    state.setores.pintura.erros,
  ];
  chartSetores.data.labels = ['CORTE','DOBRA','MONTAGEM','PINTURA'];
  chartSetores.update('none');

  // ✅ CORREÇÃO: recalcula horasErros direto dos registros ativos
  // Assim, apagar um registro = gráfico atualiza automaticamente
  const hoje = new Date().toLocaleDateString('pt-BR');
  const horasRecalc = Array(24).fill(0);
  state.registros.forEach(r => {
    if (r.data === hoje) {
      const hora = parseInt((r.hora || '00:00').split(':')[0], 10);
      if (!isNaN(hora) && hora >= 0 && hora < 24) {
        horasRecalc[hora]++;
      }
    }
  });

  // Sincroniza state para manter consistência com o cache
  state.horasErros = horasRecalc;

  // Mostra só até a hora atual, nulo nas horas futuras
  const horaAtual = new Date().getHours();
  chartHoras.data.datasets[0].data = horasRecalc.map((v, i) =>
    i <= horaAtual ? v : null
  );
  chartHoras.update('none');

  renderFluxoHeatmap();
  updateChartDiario();
}

// ===========================
// XLSX UPLOAD
// ===========================
// Converte formato XLSX hifenado para setas: CORTE-DOBRA-HUB → CORTE → DOBRA → HUB
function normalizarFluxo(fluxo) {
  if (!fluxo) return 'CORTE → HUB';
  if (fluxo.includes('→')) return fluxo.trim();
  return fluxo.trim().toUpperCase().split('-').map(s => s.trim()).join(' → ');
}

function handleXLSX(event) {
  const file = event.target.files[0] || (event.dataTransfer && event.dataTransfer.files[0]);
  if (!file) return;
  if (!window.XLSX) { toast('Biblioteca XLSX não carregada.', 'error'); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      const dataRows = rows.filter((r, i) => {
        if (!r || r.length < 3) return false;
        const first = String(r[0]).toLowerCase();
        if (i === 0 && (first.includes('setor') || first.includes('id'))) return false;
        return true;
      });
      let count = 0, ignoradas = 0;
      dataRows.forEach(cols => {
        const [setorRaw, fisicoRaw, sistemicoRaw, opRaw, fluxoRaw, obsRaw] = cols.map(c => String(c).trim());
        const setor = setorRaw.toLowerCase();
        if (!state.setores[setor]) { ignoradas++; return; }
        const fisico = parseInt(fisicoRaw) || 0;
        const sistemico = parseInt(sistemicoRaw) || 0;
        const op = opRaw || '—';
        const fluxo = normalizarFluxo(fluxoRaw || '');
        const obs = obsRaw || '';
        const diff = Math.abs(fisico - sistemico);

        // Sempre contabiliza, com ou sem divergência
        state.setores[setor].erros++;
        state.setoresDia[setor] = (state.setoresDia[setor] || 0) + 1;
        state.fluxoErros[fluxo] = (state.fluxoErros[fluxo] || 0) + 1;
        const horaIdx = new Date().getHours();
        state.horasErros[horaIdx]++;

        state.registros.unshift({
          id: state.registros.length + 1,
          hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          data: new Date().toISOString().slice(0,10),
          setor, fisico, sistemico, diff, fluxo, op, obs,
          severity: diff > 5 ? 'alto' : diff > 0 ? 'medio' : 'baixo',
        });
        count++;
      });
      const _h = new Date().toISOString().slice(0,10);
      if (state.diaAtivo !== _h) state.diaAtivo = _h;
      atualizarKPIs(); atualizarFluxoVisual(); updateCharts(); renderSetores(); renderTabela(); atualizarBadges();
      salvarCache();
      closeModal('modalUpload');
      adicionarLog('importar', state.usuarioAtivo || 'sistema', `${count} registros importados via XLSX${ignoradas > 0 ? ' (' + ignoradas + ' ignoradas)' : ''}`);
      toast(ignoradas > 0 ? `${count} importados · ${ignoradas} ignorada(s)` : `${count} registros importados!`, count > 0 ? 'success' : 'error');
    } catch(err) {
      toast('Erro ao ler o arquivo XLSX: ' + err.message, 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

// ─── EXPORT XLSX ───────────────────────────────────────────
function _xlsxBase(wb, filename) {
  XLSX.writeFile(wb, `${filename}-${new Date().toISOString().slice(0,10)}.xlsx`);
  toast('Exportado como XLSX!', 'success');
}

// Export: VISÃO DIÁRIA — só registros de hoje + resumo do dia
function exportXLSXDiario(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  if (!window.XLSX) { toast('Biblioteca XLSX não carregada.', 'error'); return; }

  const hoje = state.diaAtivo || new Date().toISOString().slice(0,10);
  const regsDia = state.registros.filter(r => r.data === hoje);

  if (!regsDia.length) { toast('Nenhum registro do dia para exportar.', 'info'); return; }

  const wsdata = [
    ['ID','Horário','Setor','Físico','Sistêmico','Diferença','Caminho de Fluxo','O.P.','Severidade','Observação'],
    ...regsDia.map(r => [r.id, r.hora, r.setor.toUpperCase(), r.fisico, r.sistemico, r.diff, r.fluxo, r.op, r.severity, r.obs])
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsdata);
  ws['!cols'] = [{wch:6},{wch:9},{wch:12},{wch:8},{wch:10},{wch:10},{wch:35},{wch:14},{wch:12},{wch:25}];

  const resumo = [
    ['Setor','Erros Hoje','Lotes Conferidos','Taxa de Erro'],
    ['CORTE',   state.setoresDia.corte    || 0, '-', '-'],
    ['DOBRA',   state.setoresDia.dobra    || 0, '-', '-'],
    ['MONTAGEM',state.setoresDia.montagem || 0, '-', '-'],
    ['PINTURA', state.setoresDia.pintura  || 0, '-', '-'],
    ['TOTAL',   (state.setoresDia.corte||0)+(state.setoresDia.dobra||0)+(state.setoresDia.montagem||0)+(state.setoresDia.pintura||0),
                state.lotesConferidos || 0,
                state.lotesConferidos > 0
                  ? (((state.setoresDia.corte||0)+(state.setoresDia.dobra||0)+(state.setoresDia.montagem||0)+(state.setoresDia.pintura||0)) / state.lotesConferidos * 100).toFixed(1) + '%'
                  : '-']
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(resumo);
  ws2['!cols'] = [{wch:14},{wch:14},{wch:18},{wch:14}];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Registros do Dia');
  XLSX.utils.book_append_sheet(wb, ws2, 'Resumo Diário');
  _xlsxBase(wb, `hub-diario-${state.fabricaAtiva.replace(/\s/g,'-')}`);
}

// Export: VISÃO GERAL — dados acumulados da unidade
function exportXLSXGeral(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  if (!window.XLSX) { toast('Biblioteca XLSX não carregada.', 'error'); return; }

  const totalErros = ['corte','dobra','montagem','pintura'].reduce((a,s) => a + (state.setores[s]?.erros || 0), 0);
  const taxa = state.lotesAcumulados > 0
    ? (totalErros / state.lotesAcumulados * 100).toFixed(1) + '%' : '-';

  const resumo = [
    ['Unidade', state.fabricaAtiva],
    ['Data Exportação', new Date().toLocaleDateString('pt-BR')],
    [],
    ['Setor','Erros Acumulados','Erros Hoje'],
    ['CORTE',   state.setores.corte.erros,    state.setoresDia.corte    || 0],
    ['DOBRA',   state.setores.dobra.erros,    state.setoresDia.dobra    || 0],
    ['MONTAGEM',state.setores.montagem.erros, state.setoresDia.montagem || 0],
    ['PINTURA', state.setores.pintura.erros,  state.setoresDia.pintura  || 0],
    [],
    ['Total Erros', totalErros],
    ['Lotes Acumulados', state.lotesAcumulados || 0],
    ['Taxa de Erro Geral', taxa],
  ];
  const ws = XLSX.utils.aoa_to_sheet(resumo);
  ws['!cols'] = [{wch:22},{wch:20},{wch:14}];

  const fluxo = [
    ['Caminho de Fluxo','Erros Acumulados'],
    ...Object.entries(state.fluxoErros).map(([k,v]) => [k, v])
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(fluxo);
  ws2['!cols'] = [{wch:40},{wch:18}];

    // Aba 3 — Lista detalhada de todos os registros acumulados
  const wsdata3 = [
    ['ID','Data','Horário','Setor','Físico','Sistêmico','Diferença','Caminho de Fluxo','O.P.','Severidade','Observação'],
    ...state.registros.map(r => [
      r.id, r.data, r.hora,
      r.setor.toUpperCase(),
      r.fisico, r.sistemico, r.diff,
      r.fluxo, r.op, r.severity, r.obs
    ])
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(wsdata3);
  ws3['!cols'] = [
    {wch:6},{wch:12},{wch:9},{wch:12},
    {wch:8},{wch:10},{wch:10},
    {wch:35},{wch:14},{wch:12},{wch:25}
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws,  'Resumo Geral');
  XLSX.utils.book_append_sheet(wb, ws2, 'Erros por Fluxo');
  XLSX.utils.book_append_sheet(wb, ws3, 'Registros Detalhados');
  _xlsxBase(wb, `hub-geral-${state.fabricaAtiva.replace(/\s/g,'-')}`);
}

// Export: HISTÓRICO — obedece filtros ativos de setor e fluxo
function exportXLSXHistorico(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  if (!window.XLSX) { toast('Biblioteca XLSX não carregada.', 'error'); return; }

  const fSetor = document.getElementById('filterSetor')?.value || '';
  const fFluxo = document.getElementById('filterFluxo')?.value || '';

  let regs = state.registros;
  if (fSetor) regs = regs.filter(r => r.setor === fSetor);
  if (fFluxo) regs = regs.filter(r => r.fluxo === fFluxo);

  if (!regs.length) { toast('Nenhum registro encontrado com os filtros aplicados.', 'info'); return; }

  const wsdata = [
    ['ID','Horário','Data','Setor','Físico','Sistêmico','Diferença','Caminho de Fluxo','O.P.','Severidade','Observação'],
    ...regs.map(r => [r.id, r.hora, r.data, r.setor.toUpperCase(), r.fisico, r.sistemico, r.diff, r.fluxo, r.op, r.severity, r.obs])
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsdata);
  ws['!cols'] = [{wch:6},{wch:9},{wch:12},{wch:12},{wch:8},{wch:10},{wch:10},{wch:35},{wch:14},{wch:12},{wch:25}];

  const label = [fSetor ? `Setor: ${fSetor.toUpperCase()}` : 'Todos os Setores', fFluxo ? `Fluxo: ${fFluxo}` : 'Todos os Fluxos'].join(' | ');
  const info = [['Filtros Aplicados', label], ['Total de Registros', regs.length], []];
  const ws2 = XLSX.utils.aoa_to_sheet(info);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Histórico Filtrado');
  XLSX.utils.book_append_sheet(wb, ws2, 'Info Exportação');
  _xlsxBase(wb, `hub-historico-${state.fabricaAtiva.replace(/\s/g,'-')}`);
}

// ===========================
// THEME TOGGLE
// ===========================
(function(){
  const t = document.querySelector('[data-theme-toggle]');
  const r = document.documentElement;
  let d = r.getAttribute('data-theme') || 'dark';
  r.setAttribute('data-theme', d);
  function setIcon(theme) {
    if (!t) return;
    t.innerHTML = theme === 'dark'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }
  setIcon(d);
  if (t) t.addEventListener('click', () => {
    d = d === 'dark' ? 'light' : 'dark';
    r.setAttribute('data-theme', d);
    setIcon(d);
    setTimeout(updateCharts, 50);
  });
})();

// ===========================
// VISÃO DIÁRIA
// ===========================
function renderDiario() {
  const hojeTexto = new Date().toLocaleDateString('pt-BR', { weekday:'long', day:'2-digit', month:'long', year:'numeric' });
  const elData = document.getElementById('dataHoje');
  if (elData) elData.textContent = hojeTexto;

  const hoje = new Date().toLocaleDateString('pt-BR');

  // Sincronizar diaAtivo: se nunca foi resetado, usar 'hoje'
  if (!state.diaAtivo || (!state.diaAtivo.startsWith('reset_') && state.diaAtivo !== hoje)) {
    state.diaAtivo = hoje;
  }

  // Registros visíveis na visão diária
  const registrosDia = state.diaAtivo === hoje
    ? state.registros.filter(r => (r.data || hoje) === hoje)
    : [];

  // Erros Hoje = soma setoresDia (inclui ajuste manual nos Setores + registros)
  const errosHoje = (state.setoresDia.corte||0) + (state.setoresDia.dobra||0) +
                    (state.setoresDia.montagem||0) + (state.setoresDia.pintura||0);
  const lotesDia  = state.lotesConferidos || 0;
  const taxa = lotesDia > 0 ? (errosHoje / lotesDia * 100).toFixed(1) + '%' : '-';

  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('kpiDTotal',     errosHoje);
  set('kpiDRegistros', lotesDia);
  set('kpiDTaxa',      taxa);

  const taxaMeta = document.getElementById('kpiDTaxaMeta');
  if (taxaMeta) taxaMeta.textContent = lotesDia > 0
    ? `de ${lotesDia} lotes conferidos`
    : 'lotes não definidos';

  // Setor crítico do dia
  const contagemSetor = {};
  ['corte','dobra','montagem','pintura'].forEach(s => {
    if ((state.setoresDia[s]||0) > 0) contagemSetor[s] = state.setoresDia[s];
  });
  const picoSetor = Object.entries(contagemSetor).sort((a,b)=>b[1]-a[1])[0];
  set('kpiDPico', picoSetor ? picoSetor[0].toUpperCase() : '—');
  set('kpiDUltimo', registrosDia.length > 0 ? registrosDia[0].hora : '—');

  // Resumo por setor — usa setoresDia
  const resumo = document.getElementById('resumoSetoresDiario');
  if (resumo) {
    const setoresList = ['corte','dobra','montagem','pintura'];
    const cores = {
      corte:    'var(--color-primary)',
      dobra:    'var(--color-orange)',
      montagem: 'var(--color-success)',
      pintura:  'var(--color-purple)'
    };
    const maxErros = Math.max(...setoresList.map(s => state.setoresDia[s] || 0), 1);
    resumo.innerHTML = setoresList.map(s => {
      const n   = state.setoresDia[s] || 0;
      const cor = cores[s];
      const pct    = Math.min(100, Math.round((n / maxErros) * 100));
      const pctDia = errosHoje > 0 ? Math.round((n / errosHoje) * 100) : 0;
      return `<div style="background:var(--color-surface-offset);border:1px solid var(--color-border);border-radius:var(--radius-lg);padding:var(--space-4);min-height:110px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="font-size:0.65rem;font-weight:700;color:${cor};text-transform:uppercase;letter-spacing:0.06em;margin-bottom:var(--space-2);">${s}</div>
          <div style="font-size:2rem;font-weight:800;font-family:var(--font-mono);color:${cor};line-height:1;">${n}</div>
          <div style="font-size:var(--text-xs);color:var(--color-text-muted);margin-top:var(--space-1);">${pctDia}% dos erros do dia</div>
        </div>
        <div style="margin-top:var(--space-3);">
          <div style="height:5px;width:100%;background:var(--color-surface-dynamic);border-radius:var(--radius-full);overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${cor};border-radius:var(--radius-full);transition:width 0.6s cubic-bezier(0.34,1.56,0.64,1);"></div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  // Tabela de registros do dia
  const tbody = document.getElementById('tabelaDiarioCorpo');
  const vazio = document.getElementById('tabelaDiarioVazio');
  if (!tbody) return;
  if (registrosDia.length === 0) {
    tbody.innerHTML = '';
    if (vazio) vazio.style.display = 'flex';
    return;
  }
  if (vazio) vazio.style.display = 'none';
  tbody.innerHTML = registrosDia.slice(0, 30).map((r, i) => {
    const fotoCell = r.foto
      ? `<img src="${r.foto}" alt="Foto OP ${r.op}" style="width:44px;height:44px;object-fit:cover;border-radius:var(--radius-sm);border:1px solid var(--color-border);cursor:zoom-in;display:block" onclick="abrirFotoModal('${r.id}')" title="Ver foto do lote">`
      : `<span style="color:var(--color-text-faint);font-size:var(--text-xs)">—</span>`;
    return `<tr>
      <td style="color:var(--color-text-faint);font-family:var(--font-mono)">${String(r.id).padStart(3, '0')}</td>
      <td style="font-family:var(--font-mono)">${r.hora}</td>
      <td><span class="setor-pill ${r.setor}">${r.setor.toUpperCase()}</span></td>
      <td style="color:var(--color-text-muted);font-size:0.7rem;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.fluxo}</td>
      <td style="font-family:var(--font-mono);font-size:var(--text-xs)">${r.op}</td>
      <td style="font-family:var(--font-mono);font-weight:600">${r.fisico}</td>
      <td style="font-family:var(--font-mono);font-weight:600">${r.sistemico}</td>
      <td style="font-family:var(--font-mono);font-weight:700;color:${r.diff > 0 ? 'var(--color-error)' : 'var(--color-success)'}">${r.diff > 0 ? r.diff : '0'}</td>
      <td><span class="severity-pill ${r.severity}">${r.severity}</span></td>
      <td class="obs-cell" data-obs="${r.obs}">${r.obs}</td>
      <td style="text-align:center">${fotoCell}</td>
      <td style="white-space:nowrap">
        <button class="btn-icon" onclick="abrirEditarRegistro(${state.registros.indexOf(r)})" style="width:28px;height:28px" title="Editar"><i data-lucide="pencil" width="14" height="14" style="color:var(--color-primary)"></i></button>
        <button class="btn-icon" onclick="removerRegistro(${state.registros.indexOf(r)})" style="width:28px;height:28px" title="Remover"><i data-lucide="trash-2" width="14" height="14" style="color:var(--color-error)"></i></button>
      </td>
    </tr>`;
  }).join('');
  lucide.createIcons();
}

function confirmarResetDia() {
  const input = document.getElementById('resetDiaResponsavel');
  const erro  = document.getElementById('resetDiaResponsavelErro');
  const btn   = document.getElementById('btnConfirmarResetDia');

  input.value = state.usuarioAtivo || '';
  input.style.borderColor = '';
  erro.style.display = 'none';

  const preenchido = input.value.trim().length > 0;
  btn.disabled      = !preenchido;
  btn.style.opacity = preenchido ? '1' : '0.45';
  btn.style.cursor  = preenchido ? 'pointer' : 'not-allowed';

  input.oninput = () => {
    const ok = input.value.trim().length > 0;
    btn.disabled      = !ok;
    btn.style.opacity = ok ? '1' : '0.45';
    btn.style.cursor  = ok ? 'pointer' : 'not-allowed';
    if (ok) {
      input.style.borderColor = '';
      erro.style.display = 'none';
    }
  };

  btn.onclick = () => executarResetDia();

  openModal('modalResetDia');
  lucide.createIcons();
  setTimeout(() => input.focus(), 150);
}

function fecharModalResetDia() {
  closeModal('modalResetDia');
  document.getElementById('resetDiaResponsavel').value = '';
  document.getElementById('resetDiaResponsavelErro').style.display = 'none';
}

function executarResetDia() {
  const input       = document.getElementById('resetDiaResponsavel');
  const erro        = document.getElementById('resetDiaResponsavelErro');
  const responsavel = input.value.trim();

  // Dupla validação — segurança extra
  if (!responsavel) {
    input.style.borderColor = 'var(--color-error)';
    erro.style.display = 'block';
    input.focus();
    return;
  }

  fecharModalResetDia();

  // Lógica original preservada
  state.diaAtivo       = 'reset_' + Date.now();
  state.lotesConferidos = 0;
  state.setoresDia     = { corte: 0, dobra: 0, montagem: 0, pintura: 0 };

  adicionarLog('resetar', responsavel, `Reset da Visão Diária por ${responsavel} — Visão Geral acumulada preservada`);
  salvarCache();
  renderDiario();
  updateChartDiario();
  toast(`Visão Diária resetada por ${responsavel}. Visão Geral preservada!`, 'success');
}

// ===========================
// TROCA DE FÁBRICA
// ===========================
function trocarFabrica(fab) {
  if (!fab || fab === state.fabricaAtiva) return;
  salvarCache(); // salva fábrica atual
  state.fabricaAtiva = fab;
  // resetar state para nova fábrica
  Object.keys(state.setores).forEach(s => { state.setores[s].erros = 0; state.setores[s].historico = Array(8).fill(0); });
  Object.keys(state.fluxoErros).forEach(k => state.fluxoErros[k] = 0);
  state.horasErros = Array(24).fill(0);
  state.registros = [];
  state.log = [];
  state.lotesConferidos = 0;
  state.lotesAcumulados = 0;
  state.setoresDia = { corte: 0, dobra: 0, montagem: 0, pintura: 0 };
  state.diaAtivo = new Date().toISOString().slice(0, 10);
  // tentar carregar cache da nova fábrica
  carregarCache();
  // atualizar UI
  const badge = document.getElementById('headerFabricaBadge');
  if (badge) badge.textContent = fab;
  const sel = document.getElementById('seletorFabrica');
  if (sel) sel.value = fab;
  atualizarKPIs(); atualizarFluxoVisual(); updateCharts(); renderSetores(); renderTabela(); atualizarBadges(); renderFluxo();
  const vD = document.getElementById('view-diario');
  if (vD && vD.classList.contains('active')) renderDiario();
  toast('Fábrica: ' + fab, 'info');
  document.getElementById('headerSub').textContent = 'Monitoramento acumulado · ' + fab;
}

// ===========================
// CLOCK UPDATE
// ===========================
setInterval(() => {
  const now = new Date();
  document.getElementById('lastUpdate').textContent =
    now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}, 1000);

// ===========================
// INIT
// ===========================
lucide.createIcons();
initCharts();
renderSetores();
renderFluxo();
atualizarBadges();
ativarEdicaoRapidaTablet();

// Carregar do cache (localStorage - mesma aba/dia)
const cacheCarregado = carregarCache();
const _sel = document.getElementById('seletorFabrica');
if (_sel) _sel.value = state.fabricaAtiva;
const _badge = document.getElementById('headerFabricaBadge');
if (_badge) _badge.textContent = state.fabricaAtiva;
if (cacheCarregado) {
  atualizarKPIs();
  atualizarFluxoVisual();
  updateCharts();
  renderSetores();
  renderTabela();
  atualizarBadges();
  renderFluxo();
  renderDiario();
  setTimeout(updateChartDiario, 100);
  toast(`Dados de ${state.fabricaAtiva} restaurados.`, 'info');
} else {
  renderDiario();
  setTimeout(updateChartDiario, 100);
}

function toggleSidebar() {
  const app = document.querySelector('.app');
  app.classList.toggle('sidebar-collapsed');
}

// ===========================
// OBSERVAÇÃO POPOVER
// ===========================
function initObsPopover() {
  const popover = document.getElementById('obsPopover');
  const popText = document.getElementById('obsPopoverText');
  if (!popover || !popText) {
    console.warn('obsPopover não encontrado no DOM');
    return;
  }

  let currentCell = null;

  document.addEventListener('click', function(e) {
    const cell = e.target.closest('.obs-cell');

    if (!cell) {
      popover.style.display = 'none';
      currentCell = null;
      return;
    }

    e.stopPropagation();

    const obs = (cell.dataset.obs || '').trim();
    if (!obs) {
      popover.style.display = 'none';
      return;
    }

    if (currentCell === cell && popover.style.display === 'block') {
      popover.style.display = 'none';
      currentCell = null;
      return;
    }

    popText.textContent = obs;
    popover.style.display = 'block';
    currentCell = cell;

    const rect = cell.getBoundingClientRect();
    let x = rect.left;
    let y = rect.bottom + 8;

    requestAnimationFrame(() => {
      const pw = popover.offsetWidth;
      const ph = popover.offsetHeight;
      if (x + pw > window.innerWidth - 16) x = window.innerWidth - pw - 16;
      if (y + ph > window.innerHeight - 16) y = rect.top - ph - 8;
      popover.style.left = x + 'px';
      popover.style.top  = y + 'px';
    });
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      popover.style.display = 'none';
      currentCell = null;
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initObsPopover);
} else {
  initObsPopover();
}

// ===========================
// EDITAR REGISTRO
// ===========================
function abrirEditarRegistro(idx) {
  const reg = state.registros[idx];
  if (!reg) return;

  state.pendingEditIdx = idx;

  // Preenche o modal de registro com os dados atuais
  document.getElementById('modalSetor').value    = reg.setor;
  document.getElementById('modalQtdFisico').value  = reg.fisico;
  document.getElementById('modalQtdSistemico').value = reg.sistemico;
  document.getElementById('modalOP').value       = reg.op;
  document.getElementById('modalFluxo').value    = reg.fluxo;
  document.getElementById('modalObs').value      = reg.obs || '';

  // Muda o título do modal para indicar edição
  document.querySelector('#modalAddErro .modal-title').textContent = 'Editar Registro';

  // Troca o botão Confirmar para salvar a edição
  const btnConfirmar = document.querySelector('#modalAddErro .btn-primary');
  btnConfirmar.setAttribute('onclick', 'salvarEdicaoRegistro()');
  btnConfirmar.innerHTML = '<i data-lucide="save" width="14" height="14"></i> Salvar Edição';

  openModal('modalAddErro');
  lucide.createIcons();
}

function salvarEdicaoRegistro() {
  const idx = state.pendingEditIdx;
  const regAntigo = state.registros[idx];
  if (idx == null || !regAntigo) return;

  const setor = document.getElementById('modalSetor').value;
  const fisico = parseInt(document.getElementById('modalQtdFisico').value || 0);
  const sistemico = parseInt(document.getElementById('modalQtdSistemico').value || 0);
  const op = document.getElementById('modalOP').value.trim();
  const fluxo = document.getElementById('modalFluxo').value;
  const obs = document.getElementById('modalObs').value.trim();
  const diff = Math.abs(fisico - sistemico);
  const severity = diff > 5 ? 'alto' : diff > 0 ? 'medio' : 'baixo';

  // 1) desfaz impacto do registro antigo
  state.setores[regAntigo.setor].erros = Math.max(0, state.setores[regAntigo.setor].erros - 1);
  state.setoresDia[regAntigo.setor] = Math.max(0, (state.setoresDia[regAntigo.setor] || 0) - 1);

  if (state.fluxoErros[regAntigo.fluxo] !== undefined) {
    state.fluxoErros[regAntigo.fluxo] = Math.max(0, state.fluxoErros[regAntigo.fluxo] - 1);
  }

  const horaAntiga = parseInt((regAntigo.hora || '00:00').split(':')[0], 10);
  if (!isNaN(horaAntiga) && state.horasErros[horaAntiga] > 0) {
    state.horasErros[horaAntiga]--;
  }

  // 2) aplica impacto do registro novo
  state.setores[setor].erros++;
  state.setoresDia[setor] = (state.setoresDia[setor] || 0) + 1;

  if (state.fluxoErros[fluxo] !== undefined) {
    state.fluxoErros[fluxo]++;
  }

  const horaNova = new Date().getHours();
  state.horasErros[horaNova]++;

  // 3) atualiza o registro
  state.registros[idx] = {
    ...regAntigo,
    setor,
    fisico,
    sistemico,
    diff,
    fluxo,
    op,
    obs,
    severity,
    hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  };

  // 4) restaura modal para modo normal
  closeModal('modalAddErro');
  document.querySelector('#modalAddErro .modal-title').textContent = 'Registrar Erro Manual';

  const btnConfirmar = document.querySelector('#modalAddErro .btn-primary');
  btnConfirmar.setAttribute('onclick', 'confirmarRegistro()');
  btnConfirmar.innerHTML = '<i data-lucide="check" width="14" height="14"></i> Confirmar Registro';

  state.pendingEditIdx = null;

  salvarCache();
  atualizarKPIs(true);
  atualizarFluxoVisual();
  updateCharts();
  renderSetores();
  renderTabela();
  renderDiario();
  updateChartDiario();
  atualizarBadges();
  document.getElementById('lastUpdate').textContent = 'Atualizado agora';

  adicionarLog('ajuste', state.usuarioAtivo || 'sistema', `Ordem de Produção: ${op} · Setor: ${setor.toUpperCase()} · Diferença: ${diff} · Fluxo: ${fluxo}`);
  toast(`Registro ${op} atualizado com sucesso.`, 'success');
  lucide.createIcons();
}

// ===========================
// FOTO DO LOTE
// ===========================
let _fotoBase64 = null;

function previewFoto(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    _fotoBase64 = e.target.result;
    document.getElementById('fotoPreview').src = _fotoBase64;
    document.getElementById('fotoPreviewWrap').style.display = 'block';
    document.getElementById('fotoDropZone').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function removerFoto() {
  _fotoBase64 = null;
  document.getElementById('modalFotoInput').value = '';
  document.getElementById('fotoPreview').src = '';
  document.getElementById('fotoPreviewWrap').style.display = 'none';
  document.getElementById('fotoDropZone').style.display = 'flex';
}

function abrirFotoModal(id) {
  const reg = state.registros.find(r => String(r.id) === String(id));
  if (!reg || !reg.foto) return;

  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position:fixed; inset:0; background:oklch(0 0 0 / 0.85);
    display:flex; align-items:center; justify-content:center;
    z-index:9999; cursor:zoom-out; padding:var(--space-6);
  `;
  overlay.innerHTML = `
    <div style="position:relative; max-width:90vw; max-height:90vh;">
      <img src="${reg.foto}" alt="Foto OP ${reg.op}"
        style="max-width:100%; max-height:85vh; border-radius:var(--radius-md); display:block;">
      <div style="
        position:absolute; bottom:0; left:0; right:0;
        background:oklch(0 0 0 / 0.6); color:#fff;
        padding:var(--space-2) var(--space-4);
        border-radius:0 0 var(--radius-md) var(--radius-md);
        font-size:var(--text-xs);
      ">
        OP ${reg.op} · ${reg.setor.toUpperCase()} · ${reg.data} ${reg.hora}
      </div>
    </div>
  `;
  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);
}

function verificarFiltrosAtivos(aba) {
  const seletores = {
    log: ['filterLogTipo'],
    historico: ['filterSetor', 'filterFluxo', 'filterOp', 'filterSeverity']
  };
  const btnId = {
    log: 'btnLimparFiltros',
    historico: 'btnLimparFiltrosHistorico'
  };

  const ids = seletores[aba] || [];
  const algumAtivo = ids.some(id => {
    const el = document.getElementById(id);
    if (!el) return false;
    const ativo = el.tagName === 'INPUT'
      ? el.value.trim() !== ''
      : (el.options && el.value !== el.options[0].value);
    return ativo;
  });

  const btn = document.getElementById(btnId[aba]);
  if (btn) {
    btn.style.display = algumAtivo ? 'inline-flex' : 'none';
    lucide.createIcons({ elements: [btn] });
  }
}

function limparFiltros(aba) {
  const seletores = {
    log: ['filterLogTipo'],
    historico: ['filterSetor', 'filterFluxo', 'filterOp', 'filterSeverity']
  };

  (seletores[aba] || []).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.tagName === 'INPUT') {
      el.value = '';
    } else {
      el.value = el.options[0].value;
    }
  });

  verificarFiltrosAtivos(aba);

  if (aba === 'log') renderLog();
  if (aba === 'historico') renderTabela();
}

document.addEventListener('change', e => {
  if (e.target.matches('#filterLogTipo')) verificarFiltrosAtivos('log');
  if (e.target.matches('#filterSetor, #filterFluxo, #filterOp, #filterSeverity')) verificarFiltrosAtivos('historico');
});