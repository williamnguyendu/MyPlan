function initPieMonthOptions() {
  const sel = document.getElementById('pieMonthSelect');
  if (sel) sel.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === state.pieMonth ? 'selected' : ''}>Tháng ${i + 1}</option>`).join('');
}

function populateGroupFilterSelects() {
  const sorted = getAllGroupsSorted();
  const opts = '<option value="ALL">Tất cả</option>' + sorted.map((g) => `<option value="${escapeHtml(g.maNhomCongViec)}">${escapeHtml(g.tenNhomCongViec)}</option>`).join('');
  ['heatmapGroupFilter', 'lineChartGroupFilter'].forEach((id) => {
    const el = document.getElementById(id); if (!el) return;
    el.innerHTML = opts;
    const key = id === 'heatmapGroupFilter' ? 'heatmapGroupFilter' : 'lineChartGroupFilter';
    state[key] = state[key] === 'ALL' || sorted.some((g) => g.maNhomCongViec === state[key]) ? state[key] : 'ALL';
    el.value = state[key];
  });
}

function getHeatmapCellStyle(val, maxVal) {
  if (!val || !maxVal) return 'background-color:#ffffff;color:#94a3b8;';
  const light = Math.round(90 - (val / maxVal) * 64);
  return `background-color:hsl(214, 88%, ${light}%);color:${light < 55 ? '#ffffff' : '#0f172a'};font-weight:700;`;
}

function renderStatsPage() {
  const y = state.heatmapYear;
  document.getElementById('heatmapYearLabel').textContent = y;
  document.getElementById('lineChartYearText').textContent = `Năm ${y}`;
  document.getElementById('groupHeatmapYearText').textContent = `Năm ${y}`;
  document.getElementById('goalStatsYearText').textContent = `Năm ${y}`;
  populateGroupFilterSelects();
  renderDayMonthHeatmap(y);
  renderMonthlyLineChart(y);
  renderGroupMonthHeatmap(y);
  renderGoalStatsTable(y);
  renderBothPieCharts();
}

function renderDayMonthHeatmap(year) {
  const now = getVietnamNow(), fGrp = state.heatmapGroupFilter || 'ALL';
  const counts = Array.from({ length: 12 }, () => Array(32).fill(0));
  let maxC = 0;
  state.tasks.forEach((t) => {
    if (fGrp !== 'ALL' && t.nhomCongViec !== fGrp) return;
    const p = parseTaskDMY(t.ngayThucHien);
    if (p && p.y === year && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= 31) { counts[p.m - 1][p.d]++; if (counts[p.m - 1][p.d] > maxC) maxC = counts[p.m - 1][p.d]; }
  });
  let head = '<th>Tháng \\ Ngày</th>' + Array.from({ length: 31 }, (_, i) => `<th>${i + 1}</th>`).join('') + '<th>Tổng</th>';
  let body = '';
  for (let m = 1; m <= 12; m++) {
    const days = new Date(year, m, 0).getDate(); let tot = 0, cells = `<td class="heatmap-month-label">Tháng ${m}</td>`;
    for (let d = 1; d <= 31; d++) {
      if (d > days) cells += `<td class="heatmap-invalid-day"></td>`;
      else { const v = counts[m - 1][d]; tot += v; cells += (year === now.getFullYear() && m === now.getMonth() + 1 && d === now.getDate()) ? `<td class="heatmap-today-cell">${v}</td>` : `<td style="${getHeatmapCellStyle(v, maxC)}">${v}</td>`; }
    }
    body += `<tr>${cells}<td class="heatmap-total-col">${tot}</td></tr>`;
  }
  document.getElementById('heatmapTable').innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
}

function renderMonthlyLineChart(year) {
  const c = document.getElementById('monthlyLineChartContainer'), fGrp = state.lineChartGroupFilter || 'ALL';
  const mCounts = Array(12).fill(0); let tot = 0;
  state.tasks.forEach((t) => { if (fGrp !== 'ALL' && t.nhomCongViec !== fGrp) return; const p = parseTaskDMY(t.ngayThucHien); if (p && p.y === year && p.m >= 1 && p.m <= 12) { mCounts[p.m - 1]++; tot++; } });
  const grp = state.groups.find((g) => g.maNhomCongViec === fGrp);
  document.getElementById('lineChartSummaryText').textContent = `${grp ? `Nhóm "${grp.tenNhomCongViec}"` : 'Tất cả nhóm công việc'} • Tổng cả năm ${year}: ${tot} công việc`;

  const w = 920, h = 270, pl = 48, pr = 28, pt = 30, pb = 42, pw = w - pl - pr, ph = h - pt - pb;
  const yMax = Math.ceil(Math.max(...mCounts, 4) / 4) * 4;
  let grid = '';
  for (let i = 0; i <= 4; i++) { const y = pt + ph - (ph * i) / 4; grid += `<line x1="${pl}" y1="${y}" x2="${w - pr}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${i === 0 ? 'none' : '4 4'}"/><text x="${pl - 10}" y="${y + 4}" text-anchor="end" font-size="11.5" font-weight="600" fill="#64748b">${Math.round((yMax / 4) * i)}</text>`; }
  const pts = mCounts.map((cnt, i) => ({ x: pl + (pw * i) / 11, y: pt + ph - (cnt / yMax) * ph, cnt, m: i + 1 }));
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `M ${pts[0].x.toFixed(1)} ${(pt + ph).toFixed(1)} ` + pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ` L ${pts[11].x.toFixed(1)} ${(pt + ph).toFixed(1)} Z`;
  const nodes = pts.map((p) => `<g><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="#2563eb" stroke="#fff" stroke-width="2.5"><title>T${p.m}/${year}: ${p.cnt}</title></circle><text x="${p.x.toFixed(1)}" y="${(p.y - 12).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#1d4ed8">${p.cnt}</text><text x="${p.x.toFixed(1)}" y="${h - 14}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">T${p.m}</text></g>`).join('');
  c.innerHTML = `<svg class="line-chart-svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="lGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2563eb" stop-opacity="0.22"/><stop offset="100%" stop-color="#2563eb" stop-opacity="0.01"/></linearGradient></defs>${grid}<path d="${area}" fill="url(#lGrad)"/><path d="${line}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${nodes}</svg>`;
}

function renderGroupMonthHeatmap(year) {
  const el = document.getElementById('groupMonthHeatmapTable'), list = getAllGroupsSorted();
  if (!list.length) { el.innerHTML = `<tbody><tr><td style="padding:24px;color:#64748b;">Chưa có nhóm công việc.</td></tr></tbody>`; return; }
  const idxMap = {}; list.forEach((g, i) => { idxMap[g.maNhomCongViec] = i; });
  const mat = Array.from({ length: list.length }, () => Array(13).fill(0)); let maxC = 0, grand = 0;
  state.tasks.forEach((t) => { const p = parseTaskDMY(t.ngayThucHien); if (p && p.y === year && idxMap[t.nhomCongViec] !== undefined) { mat[idxMap[t.nhomCongViec]][p.m]++; grand++; if (mat[idxMap[t.nhomCongViec]][p.m] > maxC) maxC = mat[idxMap[t.nhomCongViec]][p.m]; } });
  const head = '<th>Nhóm công việc</th>' + Array.from({ length: 12 }, (_, i) => `<th>T${i + 1}</th>`).join('') + '<th>Tổng nhóm (%)</th>';
  const body = list.map((g, i) => { let tot = 0, cells = ''; for (let m = 1; m <= 12; m++) { tot += mat[i][m]; cells += `<td style="${getHeatmapCellStyle(mat[i][m], maxC)}">${mat[i][m]}</td>`; } return `<tr><td class="heatmap-month-label">${escapeHtml(g.tenNhomCongViec)} ${getGroupTypeBadgeHtml(g.loaiCongViec)}</td>${cells}<td class="heatmap-total-col">${tot} <span class="group-pct-sub">(${grand ? ((tot / grand) * 100).toFixed(1) : '0.0'}%)</span></td></tr>`; }).join('');
  el.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
}

function renderGoalStatsTable(year) {
  const el = document.getElementById('goalStatsTable'), goals = state.goals.filter((g) => Number(g.namThucHien) === year);
  if (!goals.length) { el.innerHTML = `<tbody><tr><td style="padding:24px;color:#64748b;">Chưa có Mục tiêu năm nào trong năm ${year}.</td></tr></tbody>`; return; }
  const gInfo = {}, gOrder = {}; getAllGroupsSorted().forEach((g, i) => { gInfo[g.maNhomCongViec] = g; gOrder[g.maNhomCongViec] = i; });
  const sorted = [...goals].sort((a, b) => (gOrder[a.nhomCongViec] ?? 9999) - (gOrder[b.nhomCongViec] ?? 9999) || a.thangThucHien - b.thangThucHien);
  const tMap = {}; state.tasks.forEach((t) => { tMap[t.maCongViec] = t; });
  let maxC = 0;
  const rows = sorted.map((gl) => {
    const ids = getLinkedTaskIdsOfGoal(gl.maMucTieu), mc = Array(13).fill(0);
    ids.forEach((id) => { const p = parseTaskDMY(tMap[id]?.ngayThucHien); if (p && p.y === year) { mc[p.m]++; if (mc[p.m] > maxC) maxC = mc[p.m]; } });
    return { gl, mc, prog: computeTaskProgressStats(ids) };
  });
  const head = '<th>Nhóm công việc</th><th>Mục tiêu năm</th>' + Array.from({ length: 12 }, (_, i) => `<th>T${i + 1}</th>`).join('') + '<th>Tổng</th><th>Tiến độ thực hiện (% &amp; Số lượng)</th>';
  const body = rows.map(({ gl, mc, prog }) => {
    const g = gInfo[gl.nhomCongViec];
    // Thứ tự hiển thị mới: Đã hoàn thành -> Đang thực hiện -> Chưa thực hiện
    const bar = prog.total
      ? `<div class="stacked-bar-track">
           <div class="stacked-seg-done" style="width:${prog.donePct.toFixed(1)}%" title="Đã hoàn thành: ${prog.done}"></div>
           <div class="stacked-seg-doing" style="width:${prog.doingPct.toFixed(1)}%" title="Đang thực hiện: ${prog.doing}"></div>
           <div class="stacked-seg-todo" style="width:${prog.todoPct.toFixed(1)}%" title="Chưa thực hiện: ${prog.todo}"></div>
         </div>
         <div class="stacked-bar-legend">
           <span class="stacked-legend-chip"><i class="dot dot-done"></i> ${prog.done} (${prog.donePct.toFixed(0)}%)</span>
           <span class="stacked-legend-chip"><i class="dot dot-doing"></i> ${prog.doing} (${prog.doingPct.toFixed(0)}%)</span>
           <span class="stacked-legend-chip"><i class="dot dot-todo"></i> ${prog.todo} (${prog.todoPct.toFixed(0)}%)</span>
         </div>`
      : `<span style="font-size:12px;color:#94a3b8;">Chưa gắn công việc (0)</span>`;
    return `<tr><td class="heatmap-month-label">${g ? `${escapeHtml(g.tenNhomCongViec)} ${getGroupTypeBadgeHtml(g.loaiCongViec)}` : '<span style="color:#64748b;font-style:italic;">Chưa phân nhóm</span>'}</td><td class="goal-stats-name-cell"><div>${escapeHtml(gl.tenMucTieu)}</div><span style="font-size:11px;color:#64748b;">T${gl.thangThucHien}/${gl.namThucHien}</span></td>${Array.from({ length: 12 }, (_, i) => `<td style="${getHeatmapCellStyle(mc[i + 1], maxC)}">${mc[i + 1]}</td>`).join('')}<td class="heatmap-total-col">${prog.total}</td><td class="goal-stats-progress-cell">${bar}</td></tr>`;
  }).join('');
  el.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`;
}

function renderBothPieCharts() {
  const y = state.heatmapYear, sc = state.pieScope, mo = state.pieMonth;
  document.getElementById('piePeriodSubtitle').textContent = sc === 'month' ? `Dữ liệu kỳ: Tháng ${pad2(mo)}/${y}` : `Dữ liệu kỳ: Toàn bộ năm ${y}`;
  const groups = getAllGroupsSorted(), gCnt = {}, gType = {}, tCnt = { 'Cá nhân': 0, 'Công ty': 0 };
  groups.forEach((g) => { gCnt[g.maNhomCongViec] = 0; gType[g.maNhomCongViec] = g.loaiCongViec || 'Cá nhân'; });
  let tot = 0;
  state.tasks.forEach((t) => { const p = parseTaskDMY(t.ngayThucHien); if (!p || p.y !== y || (sc === 'month' && p.m !== mo)) return; gCnt[t.nhomCongViec] = (gCnt[t.nhomCongViec] || 0) + 1; tCnt[gType[t.nhomCongViec] || 'Cá nhân']++; tot++; });
  drawDonutSvg(groups.map((g, i) => ({ name: g.tenNhomCongViec, count: gCnt[g.maNhomCongViec] || 0, pct: tot ? ((gCnt[g.maNhomCongViec] || 0) / tot) * 100 : 0, color: PIE_PALETTE[i % PIE_PALETTE.length] })), tot, document.getElementById('pieChartContainer'), document.getElementById('pieLegendContainer'));
  drawDonutSvg(['Cá nhân', 'Công ty'].map((n) => ({ name: n, count: tCnt[n] || 0, pct: tot ? ((tCnt[n] || 0) / tot) * 100 : 0, color: TYPE_COLORS[n] })), tot, document.getElementById('typePieChartContainer'), document.getElementById('typePieLegendContainer'));
}

function drawDonutSvg(items, total, chartEl, legendEl) {
  legendEl.innerHTML = items.map((it) => `<div class="pie-legend-row"><div class="pie-legend-left"><span class="pie-color-swatch" style="background:${it.color};"></span><span>${escapeHtml(it.name)}</span></div><div class="pie-legend-right"><span class="pie-count-badge">${it.count} việc</span><span class="pie-pct-badge">${it.pct.toFixed(1)}%</span></div></div>`).join('');
  if (!total) { chartEl.innerHTML = `<div class="pie-empty-state">Chưa có công việc nào trong kỳ này</div>`; return; }
  const nz = items.filter((i) => i.count > 0), cx = 105, cy = 105, r = 92; let svg = '';
  if (nz.length === 1) svg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${nz[0].color}" class="pie-slice"><title>${escapeHtml(nz[0].name)}: 100%</title></circle>`;
  else { let a = -Math.PI / 2; nz.forEach((it) => { const sa = (it.count / total) * Math.PI * 2, ea = a + sa; svg += `<path d="M ${cx} ${cy} L ${(cx + r * Math.cos(a)).toFixed(3)} ${(cy + r * Math.sin(a)).toFixed(3)} A ${r} ${r} 0 ${sa > Math.PI ? 1 : 0} 1 ${(cx + r * Math.cos(ea)).toFixed(3)} ${(cy + r * Math.sin(ea)).toFixed(3)} Z" fill="${it.color}" stroke="#fff" stroke-width="2" class="pie-slice"><title>${escapeHtml(it.name)}: ${it.count} (${it.pct.toFixed(1)}%)</title></path>`; a = ea; }); }
  chartEl.innerHTML = `<svg width="210" height="210" viewBox="0 0 210 210">${svg}<circle cx="${cx}" cy="${cy}" r="48" fill="#fff"></circle><text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="21" font-weight="800" fill="#0f172a">${total}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64748b">CÔNG VIỆC</text></svg>`;
}

function bindStatsEvents() {
  document.getElementById('btnPrevYear').addEventListener('click', () => { state.heatmapYear--; renderStatsPage(); });
  document.getElementById('btnNextYear').addEventListener('click', () => { state.heatmapYear++; renderStatsPage(); });
  document.getElementById('heatmapGroupFilter').addEventListener('change', (e) => { state.heatmapGroupFilter = e.target.value; renderDayMonthHeatmap(state.heatmapYear); });
  document.getElementById('lineChartGroupFilter').addEventListener('change', (e) => { state.lineChartGroupFilter = e.target.value; renderMonthlyLineChart(state.heatmapYear); });
  document.getElementById('pieScopeSelect').addEventListener('change', (e) => { state.pieScope = e.target.value; document.getElementById('pieMonthSelect').classList.toggle('hidden', state.pieScope !== 'month'); renderBothPieCharts(); });
  document.getElementById('pieMonthSelect').addEventListener('change', (e) => { state.pieMonth = parseInt(e.target.value, 10); renderBothPieCharts(); });
}