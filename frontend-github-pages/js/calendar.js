/**
 * Icon SVG tương ứng cho 3 trạng thái công việc
 */
function getStatusIconSvg(status) {
  if (status === 'Đã hoàn thành') {
    return `<svg viewBox="0 0 20 20" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="8" fill="#10b981" fill-opacity="0.14"></circle><path d="M6.5 10.2l2.4 2.4 4.8-5"></path></svg>`;
  }
  if (status === 'Đang thực hiện') {
    return `<svg viewBox="0 0 20 20" fill="none" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="8" fill="#f59e0b" fill-opacity="0.16"></circle><path d="M10 5.8v4.4l2.8 1.6"></path></svg>`;
  }
  return `<svg viewBox="0 0 20 20" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7.5" stroke-dasharray="3.2 2.4"></circle></svg>`;
}

/**
 * Kiểm tra công việc quá hạn: thuộc ngày trong quá khứ (GMT+7) và chưa hoàn thành
 */
function isTaskOverdue(task) {
  if (!task || task.trangThai === 'Đã hoàn thành') return false;
  const parsed = parseTaskDMY(task.ngayThucHien);
  if (!parsed) return false;

  const now = getVietnamNow();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const taskMidnight = new Date(parsed.y, parsed.m - 1, parsed.d).getTime();
  return taskMidnight < todayMidnight;
}

function buildTaskCardHtml(task, groupLabelHtml = '') {
  const overdue = isTaskOverdue(task);
  const titleHint = overdue
    ? '⚠ Công việc quá hạn! Click xem/sửa • Kéo thả sang ngày hiện tại/tương lai • Chuột phải đổi trạng thái'
    : 'Click xem/sửa • Kéo thả để đổi ngày/nhóm • Chuột phải đổi nhanh trạng thái';

  return `
    <div class="task-card ${getStatusClass(task.trangThai)} ${overdue ? 'is-overdue' : ''}" draggable="true" data-task-id="${escapeHtml(task.maCongViec)}" title="${titleHint}">
      <span class="task-status-icon">${getStatusIconSvg(task.trangThai)}</span>
      <div class="task-card-content">
        ${groupLabelHtml}
        <span class="task-title-text">${escapeHtml(task.tenCongViec)}</span>
      </div>
    </div>
  `;
}

function buildGroupWeekProgressHtml(groupId, weekDateStrSet) {
  const weekTasks = state.tasks.filter(
    (t) => t.nhomCongViec === groupId && weekDateStrSet.has(t.ngayThucHien)
  );
  const total = weekTasks.length;

  if (total === 0) {
    return `<div class="group-week-progress"><span class="gwp-empty">0 việc trong tuần</span></div>`;
  }

  const todo = weekTasks.filter((t) => t.trangThai === 'Chưa thực hiện').length;
  const doing = weekTasks.filter((t) => t.trangThai === 'Đang thực hiện').length;
  const done = weekTasks.filter((t) => t.trangThai === 'Đã hoàn thành').length;

  const todoPct = (todo / total) * 100;
  const doingPct = (doing / total) * 100;
  const donePct = (done / total) * 100;

  return `
    <div class="group-week-progress">
      <div class="gwp-head">
        <span>Tiến độ tuần</span>
        <strong>${done}/${total} (${donePct.toFixed(0)}%)</strong>
      </div>
      <div class="gwp-bar-track">
        <span class="stacked-seg-done" style="width:${donePct.toFixed(1)}%" title="Đã hoàn thành: ${done} (${donePct.toFixed(0)}%)"></span>
        <span class="stacked-seg-doing" style="width:${doingPct.toFixed(1)}%" title="Đang thực hiện: ${doing} (${doingPct.toFixed(0)}%)"></span>
        <span class="stacked-seg-todo" style="width:${todoPct.toFixed(1)}%" title="Chưa thực hiện: ${todo} (${todoPct.toFixed(0)}%)"></span>
      </div>
      <div class="gwp-legend">
        <div class="gwp-legend-row">
          <span class="gwp-legend-label"><i class="dot dot-todo"></i> Chưa làm</span>
          <span>${todo} (${todoPct.toFixed(0)}%)</span>
        </div>
        <div class="gwp-legend-row">
          <span class="gwp-legend-label"><i class="dot dot-doing"></i> Đang làm</span>
          <span>${doing} (${doingPct.toFixed(0)}%)</span>
        </div>
        <div class="gwp-legend-row">
          <span class="gwp-legend-label"><i class="dot dot-done"></i> Hoàn thành</span>
          <span>${done} (${donePct.toFixed(0)}%)</span>
        </div>
      </div>
    </div>
  `;
}

function renderWeekOverallProgressBar(weekDateStrSet) {
  const c = document.getElementById('dailyStatsContainer');
  c.classList.remove('month-mode');
  c.style.display = 'block';

  const allWeekTasks = state.tasks.filter((t) => weekDateStrSet.has(t.ngayThucHien));
  const total = allWeekTasks.length;
  const todo = allWeekTasks.filter((t) => t.trangThai === 'Chưa thực hiện').length;
  const doing = allWeekTasks.filter((t) => t.trangThai === 'Đang thực hiện').length;
  const done = allWeekTasks.filter((t) => t.trangThai === 'Đã hoàn thành').length;

  const todoPct = total ? (todo / total) * 100 : 0;
  const doingPct = total ? (doing / total) * 100 : 0;
  const donePct = total ? (done / total) * 100 : 0;

  c.innerHTML = `
    <div class="week-overall-progress-card">
      <div class="wop-head">
        <span class="wop-title">Tiến độ toàn bộ công việc trong tuần</span>
        <span class="wop-ratio">${done}/${total} hoàn thành (${donePct.toFixed(1)}%)</span>
      </div>
      <div class="wop-track">
        <span class="stacked-seg-done" style="width:${donePct.toFixed(1)}%" title="Đã hoàn thành: ${done} (${donePct.toFixed(1)}%)"></span>
        <span class="stacked-seg-doing" style="width:${doingPct.toFixed(1)}%" title="Đang thực hiện: ${doing} (${doingPct.toFixed(1)}%)"></span>
        <span class="stacked-seg-todo" style="width:${todoPct.toFixed(1)}%" title="Chưa thực hiện: ${todo} (${todoPct.toFixed(1)}%)"></span>
      </div>
      <div class="wop-legend">
        <span class="stacked-legend-chip"><i class="dot dot-todo"></i> Chưa thực hiện: ${todo} (${todoPct.toFixed(1)}%)</span>
        <span class="stacked-legend-chip"><i class="dot dot-doing"></i> Đang thực hiện: ${doing} (${doingPct.toFixed(1)}%)</span>
        <span class="stacked-legend-chip"><i class="dot dot-done"></i> Đã hoàn thành: ${done} (${donePct.toFixed(1)}%)</span>
      </div>
    </div>
  `;
}

function renderCalendarPage() {
  const isWeek = state.calendarMode === 'week';
  document.getElementById('weekCalendarWrapper').classList.toggle('hidden', !isWeek);
  document.getElementById('monthCalendarWrapper').classList.toggle('hidden', isWeek);
  isWeek ? renderWeekView() : renderMonthView();
}

function renderDailyStatsBoxes(dates, isMonthMode) {
  const c = document.getElementById('dailyStatsContainer');
  c.style.display = 'flex';
  c.classList.toggle('month-mode', Boolean(isMonthMode));
  const todayStr = formatDateDMY(getVietnamNow());
  c.innerHTML = dates.map((d) => {
    const dStr = formatDateDMY(d), dow = d.getDay(), isW = dow === 0 || dow === 6, isT = dStr === todayStr;
    const list = state.tasks.filter((t) => t.ngayThucHien === dStr);
    const todo = list.filter((t) => t.trangThai === 'Chưa thực hiện').length, doing = list.filter((t) => t.trangThai === 'Đang thực hiện').length, done = list.filter((t) => t.trangThai === 'Đã hoàn thành').length;
    return `<div class="day-stat-card ${isW ? 'is-weekend' : ''} ${isT ? 'is-today' : ''}"><div class="day-stat-header"><span>${WEEKDAY_NAMES[dow]}</span><span>${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}</span></div><div class="day-stat-counts"><div class="stat-row"><span>Chưa thực hiện</span><span class="stat-pill pill-todo">${todo}</span></div><div class="stat-row"><span>Đang thực hiện</span><span class="stat-pill pill-doing">${doing}</span></div><div class="stat-row"><span>Đã hoàn thành</span><span class="stat-pill pill-done">${done}</span></div></div></div>`;
  }).join('');
}

function renderWeekView() {
  const monday = getMondayOfWeek(state.anchorDate), todayStr = formatDateDMY(getVietnamNow());
  const weekDates = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const weekDateStrSet = new Set(weekDates.map((d) => formatDateDMY(d)));

  document.getElementById('periodLabel').textContent = `Tuần: ${formatDateDMY(weekDates[0])} — ${formatDateDMY(weekDates[6])}`;
  renderWeekOverallProgressBar(weekDateStrSet);

  document.getElementById('weekTableHead').innerHTML = `<tr><th class="group-col-header">Nhóm công việc</th>${weekDates.map((d) => {
    const dStr = formatDateDMY(d), dow = d.getDay(), isW = dow === 0 || dow === 6, isT = dStr === todayStr;
    const list = state.tasks.filter((t) => t.ngayThucHien === dStr);
    const todo = list.filter((t) => t.trangThai === 'Chưa thực hiện').length;
    const doing = list.filter((t) => t.trangThai === 'Đang thực hiện').length;
    const done = list.filter((t) => t.trangThai === 'Đã hoàn thành').length;

    return `
      <th class="${isW ? 'weekend-col' : ''} ${isT ? 'today-col' : ''}">
        <div class="th-weekday">${WEEKDAY_NAMES[dow]}</div>
        <div class="th-date">${dStr}</div>
        ${isT ? '<span class="today-pill-tag">Hôm nay</span>' : ''}
        <div class="th-day-stats">
          <div class="stat-row"><span>Chưa làm</span><span class="stat-pill pill-todo">${todo}</span></div>
          <div class="stat-row"><span>Đang làm</span><span class="stat-pill pill-doing">${doing}</span></div>
          <div class="stat-row"><span>Hoàn thành</span><span class="stat-pill pill-done">${done}</span></div>
        </div>
      </th>
    `;
  }).join('')}</tr>`;

  const groups = getActiveGroupsSorted(), tbody = document.getElementById('weekTableBody');
  if (!groups.length) { tbody.innerHTML = `<tr><td colspan="8" style="padding:32px;text-align:center;color:#64748b;">Chưa có Nhóm công việc nào đang bật. Hãy vào <strong>Cài đặt nhóm</strong>.</td></tr>`; return; }

  tbody.innerHTML = groups.map((g) => `
    <tr>
      <td class="group-name-cell">
        <div>${escapeHtml(g.tenNhomCongViec)}</div>
        ${getGroupTypeBadgeHtml(g.loaiCongViec)}
        ${buildGroupWeekProgressHtml(g.maNhomCongViec, weekDateStrSet)}
      </td>
      ${weekDates.map((d) => {
        const dStr = formatDateDMY(d), dow = d.getDay(), isW = dow === 0 || dow === 6, isT = dStr === todayStr;
        const cards = state.tasks.filter((t) => t.nhomCongViec === g.maNhomCongViec && t.ngayThucHien === dStr).map((t) => buildTaskCardHtml(t)).join('');
        return `<td class="calendar-cell ${isW ? 'weekend-cell' : ''} ${isT ? 'today-col' : ''}" data-drop-group="${escapeHtml(g.maNhomCongViec)}" data-drop-date="${dStr}"><div class="task-list">${cards}</div><button type="button" class="cell-add-btn" data-add-group="${escapeHtml(g.maNhomCongViec)}" data-add-date="${dStr}">+ Tạo công việc</button></td>`;
      }).join('')}
    </tr>
  `).join('');

  bindCalendarTaskEvents(tbody);
  bindCalendarDropZones(tbody);
}

function renderMonthView() {
  const y = state.anchorDate.getFullYear(), m = state.anchorDate.getMonth(), todayStr = formatDateDMY(getVietnamNow());
  document.getElementById('periodLabel').textContent = `Tháng ${pad2(m + 1)}/${y}`;
  const daysInM = new Date(y, m + 1, 0).getDate();
  renderDailyStatsBoxes(Array.from({ length: daysInM }, (_, i) => new Date(y, m, i + 1)), true);

  const start = getMondayOfWeek(new Date(y, m, 1)), last = new Date(y, m, daysInM);
  const end = new Date(y, m, daysInM + (last.getDay() === 0 ? 0 : 7 - last.getDay()));
  const gMap = {}; state.groups.forEach((g) => { gMap[g.maNhomCongViec] = g.tenNhomCongViec; });
  const defG = getActiveGroupsSorted()[0]?.maNhomCongViec || '';
  const cells = [], cur = new Date(start);

  while (cur <= end) {
    const dStr = formatDateDMY(cur), dow = cur.getDay(), isW = dow === 0 || dow === 6, isT = dStr === todayStr;
    const cards = state.tasks.filter((t) => t.ngayThucHien === dStr).map((t) => buildTaskCardHtml(t, `<span class="task-group-tag">${escapeHtml(gMap[t.nhomCongViec] || t.nhomCongViec)}</span>`)).join('');
    cells.push(`<div class="month-cell calendar-cell ${cur.getMonth() !== m ? 'other-month' : ''} ${isW ? 'is-weekend' : ''} ${isT ? 'today-col' : ''}" data-drop-date="${dStr}"><div class="month-cell-header"><span>${pad2(cur.getDate())}/${pad2(cur.getMonth() + 1)}</span>${isT ? '<span class="today-pill-tag">Hôm nay</span>' : ''}</div><div class="task-list">${cards}</div>${defG ? `<button type="button" class="cell-add-btn" data-add-group="${escapeHtml(defG)}" data-add-date="${dStr}">+ Tạo công việc</button>` : ''}</div>`);
    cur.setDate(cur.getDate() + 1);
  }
  const body = document.getElementById('monthGridBody');
  body.innerHTML = cells.join('');
  bindCalendarTaskEvents(body);
  bindCalendarDropZones(body);
}

/* ==========================================================================
   KÉO THẢ CÔNG VIỆC SANG NGÀY KHÁC / NHÓM KHÁC (DRAG & DROP)
   ========================================================================== */

let draggedTaskId = null;

function bindCalendarDropZones(container) {
  container.querySelectorAll('[data-drop-date]').forEach((zone) => {
    zone.addEventListener('dragover', (e) => {
      if (!draggedTaskId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      zone.classList.add('drag-over');
    });

    zone.addEventListener('dragleave', (e) => {
      if (!zone.contains(e.relatedTarget)) {
        zone.classList.remove('drag-over');
      }
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
      draggedTaskId = null;
      if (!taskId) return;

      const targetDate = zone.dataset.dropDate;
      const targetGroup = zone.dataset.dropGroup || '';
      moveTaskToCell(taskId, targetDate, targetGroup);
    });
  });
}

async function moveTaskToCell(taskId, newDateDMY, newGroupId) {
  const idx = state.tasks.findIndex((t) => t.maCongViec === taskId);
  if (idx === -1) return;

  const task = state.tasks[idx];
  const finalGroupId = newGroupId || task.nhomCongViec;
  if (task.ngayThucHien === newDateDMY && task.nhomCongViec === finalGroupId) return;

  const snapTasks = state.tasks.map((t) => ({ ...t }));
  const updatedTask = { ...task, ngayThucHien: newDateDMY, nhomCongViec: finalGroupId };

  state.tasks[idx] = updatedTask;
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveTask', {
    isEdit: true,
    maCongViec: updatedTask.maCongViec,
    tenCongViec: updatedTask.tenCongViec,
    moTa: updatedTask.moTa || '',
    nhomCongViec: updatedTask.nhomCongViec,
    ngayThucHien: updatedTask.ngayThucHien,
    trangThai: updatedTask.trangThai
  }, false);
  setSyncStatus(-1);

  if (!res || !res.success) { state.tasks = snapTasks; renderCurrentPage(); return; }
  if (res.task) { const newIdx = state.tasks.findIndex((t) => t.maCongViec === taskId); if (newIdx !== -1) state.tasks[newIdx] = res.task; }
}

/* ==========================================================================
   MENU CHUỘT PHẢI ĐỔI NHANH TRẠNG THÁI CÔNG VIỆC
   ========================================================================== */

let activeContextMenuEl = null;

function closeTaskContextMenu() {
  if (activeContextMenuEl) { activeContextMenuEl.remove(); activeContextMenuEl = null; }
}

function openTaskContextMenu(event, task) {
  event.preventDefault();
  event.stopPropagation();
  closeTaskContextMenu();

  const allStatuses = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[task.trangThai] || allStatuses;

  const menu = document.createElement('div');
  menu.className = 'task-context-menu';
  menu.innerHTML = `
    <div class="ctx-header">Đổi nhanh trạng thái</div>
    ${allStatuses.map((st) => {
      const isCurrent = task.trangThai === st;
      const isAllowed = allowed.includes(st);
      return `<button type="button" class="ctx-item ${isCurrent ? 'is-current' : ''}" data-ctx-status="${st}" ${!isAllowed || isCurrent ? 'disabled' : ''}><span class="ctx-item-left"><span class="task-status-icon">${getStatusIconSvg(st)}</span><span>${st}</span></span>${isCurrent ? '<span class="ctx-current-badge">Hiện tại</span>' : ''}</button>`;
    }).join('')}
  `;

  document.body.appendChild(menu);
  activeContextMenuEl = menu;

  const rect = menu.getBoundingClientRect();
  let left = event.clientX, top = event.clientY;
  if (left + rect.width > window.innerWidth - 8) left = window.innerWidth - rect.width - 8;
  if (top + rect.height > window.innerHeight - 8) top = window.innerHeight - rect.height - 8;
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;

  menu.querySelectorAll('[data-ctx-status]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextStatus = btn.dataset.ctxStatus;
      closeTaskContextMenu();
      quickUpdateTaskStatus(task, nextStatus);
    });
  });
}

async function quickUpdateTaskStatus(task, nextStatus) {
  if (task.trangThai === nextStatus) return;
  const snapTasks = state.tasks.map((t) => ({ ...t }));
  const idx = state.tasks.findIndex((t) => t.maCongViec === task.maCongViec);
  if (idx === -1) return;

  state.tasks[idx] = { ...state.tasks[idx], trangThai: nextStatus };
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveTask', {
    isEdit: true,
    maCongViec: task.maCongViec,
    tenCongViec: task.tenCongViec,
    moTa: task.moTa || '',
    nhomCongViec: task.nhomCongViec,
    ngayThucHien: task.ngayThucHien,
    trangThai: nextStatus
  }, false);
  setSyncStatus(-1);

  if (!res || !res.success) { state.tasks = snapTasks; renderCurrentPage(); return; }
  if (res.task) { const i = state.tasks.findIndex((t) => t.maCongViec === task.maCongViec); if (i !== -1) state.tasks[i] = res.task; }
}

function bindCalendarTaskEvents(c) {
  c.querySelectorAll('[data-task-id]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTaskContextMenu();
      const t = state.tasks.find((x) => x.maCongViec === card.dataset.taskId);
      if (t) openTaskModal(t);
    });

    card.addEventListener('contextmenu', (e) => {
      const t = state.tasks.find((x) => x.maCongViec === card.dataset.taskId);
      if (t) openTaskContextMenu(e, t);
    });

    card.addEventListener('dragstart', (e) => {
      closeTaskContextMenu();
      draggedTaskId = card.dataset.taskId;
      e.dataTransfer.setData('text/plain', draggedTaskId);
      e.dataTransfer.effectAllowed = 'move';
      setTimeout(() => card.classList.add('is-dragging'), 0);
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('is-dragging');
      draggedTaskId = null;
      document.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });
  });

  c.querySelectorAll('[data-add-date]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTaskContextMenu();
      openTaskModal(null, btn.dataset.addGroup, btn.dataset.addDate);
    });
  });
}

/* ==========================================================================
   POPUP CÔNG VIỆC
   ========================================================================== */

function openTaskModal(task = null, defG = '', defDate = '') {
  const active = getActiveGroupsSorted();
  if (!active.length) { switchPage('groups'); openGroupModal(null); return; }
  state.editingTask = task;
  document.getElementById('taskModalError').classList.add('hidden');
  document.getElementById('taskGoalSearchInput').value = '';

  const iso = dmyToIso(task ? task.ngayThucHien : (defDate || formatDateDMY(getVietnamNow())));
  document.getElementById('taskDate').value = iso;
  document.getElementById('taskGoalYearHint').textContent = getYearFromIsoDate(iso);

  const grp = state.groups.find((g) => g.maNhomCongViec === (task ? task.nhomCongViec : defG)) || active[0];
  document.getElementById('selectedGroupId').value = grp.maNhomCongViec;
  document.getElementById('groupSearchInput').value = grp.tenNhomCongViec;

  if (task) {
    document.getElementById('taskModalTitle').textContent = 'Chỉnh sửa công việc';
    document.getElementById('taskCode').value = task.maCongViec;
    document.getElementById('taskTitle').value = task.tenCongViec;
    document.getElementById('taskDesc').value = task.moTa || '';
    state.currentModalBaseStatus = task.trangThai; state.currentModalSelectedStatus = task.trangThai;
    state.taskSelectedGoalIds = [...getLinkedGoalIdsOfTask(task.maCongViec)];
    document.getElementById('btnDeleteTask').classList.remove('hidden');
  } else {
    document.getElementById('taskModalTitle').textContent = 'Tạo công việc mới';
    document.getElementById('taskCode').value = generatePreviewCode('CV');
    document.getElementById('taskTitle').value = ''; document.getElementById('taskDesc').value = '';
    state.currentModalBaseStatus = 'Chưa thực hiện'; state.currentModalSelectedStatus = 'Chưa thực hiện';
    state.taskSelectedGoalIds = [];
    document.getElementById('btnDeleteTask').classList.add('hidden');
  }
  renderStatusButtons(); renderTaskSelectedGoalChips();
  document.getElementById('taskModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('taskTitle').focus(), 40);
}

function closeTaskModal() {
  document.getElementById('taskModal').classList.add('hidden');
  document.getElementById('groupSuggestions').classList.add('hidden');
  document.getElementById('taskGoalSuggestions').classList.add('hidden');
}

function renderTaskSelectedGoalChips() {
  const wrap = document.getElementById('taskSelectedGoalsChips');
  const list = state.taskSelectedGoalIds.map((id) => state.goals.find((g) => g.maMucTieu === id)).filter(Boolean);
  wrap.innerHTML = list.map((g) => `<span class="linked-goal-chip"><span>T${g.thangThucHien}: ${escapeHtml(g.tenMucTieu)}</span><button type="button" data-remove-task-goal="${escapeHtml(g.maMucTieu)}">&times;</button></span>`).join('');
  wrap.querySelectorAll('[data-remove-task-goal]').forEach((b) => b.addEventListener('click', () => { state.taskSelectedGoalIds = state.taskSelectedGoalIds.filter((id) => id !== b.dataset.removeTaskGoal); renderTaskSelectedGoalChips(); }));
}

function setupTaskGoalAutocomplete() {
  const input = document.getElementById('taskGoalSearchInput'), dd = document.getElementById('taskGoalSuggestions');
  const render = (kw) => {
    const yr = getYearFromIsoDate(document.getElementById('taskDate').value), q = kw.trim().toLowerCase();
    const list = state.goals.filter((g) => Number(g.namThucHien) === yr && !state.taskSelectedGoalIds.includes(g.maMucTieu) && (!q || g.tenMucTieu.toLowerCase().includes(q) || `tháng ${g.thangThucHien}`.includes(q) || g.trangThai.toLowerCase().includes(q)));

    dd.innerHTML = !list.length
      ? `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không có mục tiêu năm ${yr} phù hợp</div>`
      : list.map((g) => {
          const pillCls = g.trangThai === 'Đã hoàn thành' ? 'pill-done' : g.trangThai === 'Đang thực hiện' ? 'pill-doing' : 'pill-todo';
          return `
            <div class="suggestion-item suggestion-item-stacked" data-pick-goal="${escapeHtml(g.maMucTieu)}">
              <div class="sug-main-title">${escapeHtml(g.tenMucTieu)}</div>
              <div class="sug-sub-row">
                <span>Tháng ${g.thangThucHien}/${g.namThucHien}</span>
                <span class="stat-pill ${pillCls}">${escapeHtml(g.trangThai)}</span>
              </div>
            </div>
          `;
        }).join('');

    dd.querySelectorAll('[data-pick-goal]').forEach((it) => it.addEventListener('mousedown', (e) => {
      e.preventDefault();
      state.taskSelectedGoalIds.push(it.dataset.pickGoal);
      renderTaskSelectedGoalChips();
      input.value = '';
      dd.classList.add('hidden');
    }));
    dd.classList.remove('hidden');
  };
  input.addEventListener('focus', () => render(input.value));
  input.addEventListener('input', () => render(input.value));
  document.addEventListener('click', (e) => { if (!document.getElementById('taskGoalSelectContainer').contains(e.target)) dd.classList.add('hidden'); });
}

function renderStatusButtons() {
  const all = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[state.currentModalBaseStatus] || all;
  const c = document.getElementById('statusButtonsGroup');
  c.innerHTML = all.map((st) => `<button type="button" class="status-option-btn ${state.currentModalSelectedStatus === st ? (st === 'Chưa thực hiện' ? 'active-todo' : st === 'Đang thực hiện' ? 'active-doing' : 'active-done') : ''}" data-status-val="${st}" ${!allowed.includes(st) ? 'disabled' : ''}>${st}</button>`).join('');
  c.querySelectorAll('[data-status-val]').forEach((b) => b.addEventListener('click', () => {
    state.currentModalSelectedStatus = b.dataset.statusVal;
    if (!state.editingTask) state.currentModalBaseStatus = b.dataset.statusVal === 'Đã hoàn thành' ? 'Đang thực hiện' : 'Chưa thực hiện';
    renderStatusButtons();
  }));
  document.getElementById('statusRuleHint').textContent = state.currentModalBaseStatus === 'Chưa thực hiện' ? 'Có thể chuyển sang "Đang thực hiện".' : state.currentModalBaseStatus === 'Đang thực hiện' ? 'Có thể chuyển sang "Đã hoàn thành" hoặc "Chưa thực hiện".' : 'Chỉ có thể chuyển về "Đang thực hiện".';
}

function setupGroupAutocomplete() {
  const input = document.getElementById('groupSearchInput'), hid = document.getElementById('selectedGroupId'), dd = document.getElementById('groupSuggestions');
  const render = (kw) => {
    const list = getActiveGroupsSorted().filter((g) => g.tenNhomCongViec.toLowerCase().includes(kw.trim().toLowerCase()));
    dd.innerHTML = !list.length ? `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không tìm thấy nhóm phù hợp</div>` : list.map((g) => `<div class="suggestion-item" data-gid="${escapeHtml(g.maNhomCongViec)}" data-gname="${escapeHtml(g.tenNhomCongViec)}"><span>${escapeHtml(g.tenNhomCongViec)}</span>${getGroupTypeBadgeHtml(g.loaiCongViec)}</div>`).join('');
    dd.querySelectorAll('[data-gid]').forEach((it) => it.addEventListener('mousedown', (e) => { e.preventDefault(); hid.value = it.dataset.gid; input.value = it.dataset.gname; dd.classList.add('hidden'); }));
    dd.classList.remove('hidden');
  };
  input.addEventListener('focus', () => render(''));
  input.addEventListener('input', () => { hid.value = ''; render(input.value); });
  document.addEventListener('click', (e) => { if (!document.getElementById('groupSelectContainer').contains(e.target)) dd.classList.add('hidden'); });
}

async function handleSaveTaskSubmit(e) {
  e.preventDefault();
  const isEdit = Boolean(state.editingTask), maCongViec = isEdit ? state.editingTask.maCongViec : generatePreviewCode('CV');
  const tenCongViec = document.getElementById('taskTitle').value.trim(), moTa = document.getElementById('taskDesc').value;
  let nhomCongViec = document.getElementById('selectedGroupId').value.trim();
  if (!nhomCongViec) { const ex = getActiveGroupsSorted().find((g) => g.tenNhomCongViec.toLowerCase() === document.getElementById('groupSearchInput').value.trim().toLowerCase()); if (ex) nhomCongViec = ex.maNhomCongViec; }
  if (!nhomCongViec) { const err = document.getElementById('taskModalError'); err.textContent = 'Vui lòng chọn Nhóm công việc hợp lệ.'; err.classList.remove('hidden'); return; }
  const ngayThucHien = isoToDmy(document.getElementById('taskDate').value), trangThai = state.currentModalSelectedStatus, goalIds = [...state.taskSelectedGoalIds];
  const snapT = state.tasks.map((t) => ({ ...t })), snapL = state.goalTasks.map((l) => ({ ...l }));

  const opt = { maCongViec, tenCongViec, moTa, nhomCongViec, ngayThucHien, trangThai };
  if (isEdit) { const i = state.tasks.findIndex((t) => t.maCongViec === maCongViec); if (i !== -1) state.tasks[i] = opt; } else { state.tasks.push(opt); }
  state.goalTasks = state.goalTasks.filter((l) => l.maCongViec !== maCongViec);
  goalIds.forEach((id) => state.goalTasks.push({ maMucTieu: id, maCongViec }));
  closeTaskModal(); renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveTask', { isEdit, maCongViec, tenCongViec, moTa, nhomCongViec, ngayThucHien, trangThai, goalIds }, false);
  setSyncStatus(-1);
  if (!res || !res.success) { state.tasks = snapT; state.goalTasks = snapL; renderCurrentPage(); return; }
  if (res.task) { const i = state.tasks.findIndex((t) => t.maCongViec === maCongViec); if (i !== -1) state.tasks[i] = res.task; }
  if (Array.isArray(res.goalTasks)) state.goalTasks = res.goalTasks;
  renderCurrentPage();
}

async function handleDeleteTaskClick() {
  if (!state.editingTask) return;
  const t = state.editingTask;
  if (!(await openConfirmPopup({ title: 'Xoá công việc', message: `Bạn có chắc chắn muốn xoá công việc "${t.tenCongViec}"?`, confirmLabel: 'Xoá công việc' }))) return;
  const snapT = [...state.tasks], snapL = [...state.goalTasks];
  state.tasks = state.tasks.filter((x) => x.maCongViec !== t.maCongViec);
  state.goalTasks = state.goalTasks.filter((l) => l.maCongViec !== t.maCongViec);
  closeTaskModal(); renderCurrentPage();
  setSyncStatus(1);
  const res = await callApi('deleteTask', { maCongViec: t.maCongViec }, false);
  setSyncStatus(-1);
  if (!res || !res.success) { state.tasks = snapT; state.goalTasks = snapL; renderCurrentPage(); }
}

function bindCalendarEvents() {
  document.addEventListener('click', closeTaskContextMenu);
  document.addEventListener('scroll', closeTaskContextMenu, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTaskContextMenu(); });

  document.getElementById('btnViewWeek').addEventListener('click', () => { state.calendarMode = 'week'; document.getElementById('btnViewWeek').classList.add('active'); document.getElementById('btnViewMonth').classList.remove('active'); renderCalendarPage(); });
  document.getElementById('btnViewMonth').addEventListener('click', () => { state.calendarMode = 'month'; document.getElementById('btnViewMonth').classList.add('active'); document.getElementById('btnViewWeek').classList.remove('active'); renderCalendarPage(); });
  document.getElementById('btnPrevPeriod').addEventListener('click', () => { const d = new Date(state.anchorDate); state.calendarMode === 'week' ? d.setDate(d.getDate() - 7) : d.setMonth(d.getMonth() - 1); state.anchorDate = d; renderCalendarPage(); });
  document.getElementById('btnNextPeriod').addEventListener('click', () => { const d = new Date(state.anchorDate); state.calendarMode === 'week' ? d.setDate(d.getDate() + 7) : d.setMonth(d.getMonth() + 1); state.anchorDate = d; renderCalendarPage(); });
  document.getElementById('btnToday').addEventListener('click', () => { state.anchorDate = getVietnamNow(); renderCalendarPage(); });
  document.getElementById('btnRefreshData').addEventListener('click', async () => { const res = await callApi('getInitData', {}); if (res.success) { state.groups = res.groups || []; state.tasks = res.tasks || []; state.goals = res.goals || []; state.goalTasks = res.goalTasks || []; populateGroupFilterSelects(); renderCurrentPage(); } });
  setupGroupAutocomplete(); setupTaskGoalAutocomplete();
  document.getElementById('taskDate').addEventListener('change', () => { const yr = getYearFromIsoDate(document.getElementById('taskDate').value); document.getElementById('taskGoalYearHint').textContent = yr; state.taskSelectedGoalIds = state.taskSelectedGoalIds.filter((id) => Number(state.goals.find((g) => g.maMucTieu === id)?.namThucHien) === yr); renderTaskSelectedGoalChips(); });
  document.getElementById('btnCloseTaskModal').addEventListener('click', closeTaskModal);
  document.getElementById('btnCancelTask').addEventListener('click', closeTaskModal);
  document.getElementById('taskForm').addEventListener('submit', handleSaveTaskSubmit);
  document.getElementById('btnDeleteTask').addEventListener('click', handleDeleteTaskClick);
}