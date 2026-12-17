function initGoalMonthAndYearOptions() {
  const mSelect = document.getElementById('goalMonthSelect');
  if (mSelect) mSelect.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Tháng ${i + 1}</option>`).join('');
  populateGoalYearDropdown(getVietnamNow().getFullYear());
}

function populateGoalYearDropdown(selectedYear) {
  const ySelect = document.getElementById('goalYearSelect');
  if (!ySelect) return;
  const cur = getVietnamNow().getFullYear();
  const minY = Math.min(cur - 5, selectedYear), maxY = Math.max(cur + 5, selectedYear);
  let html = '';
  for (let y = minY; y <= maxY; y++) html += `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>Năm ${y}</option>`;
  ySelect.innerHTML = html;
}

function renderGoalsPage() {
  const year = state.goalsYear, now = getVietnamNow();
  const curYear = now.getFullYear(), curMonth = now.getMonth() + 1;
  document.getElementById('goalYearTitle').textContent = `Mục tiêu năm ${year}`;

  let headers = '<th class="group-col-header">Nhóm công việc</th>';
  for (let m = 1; m <= 12; m++) {
    const isNow = year === curYear && m === curMonth;
    const mGoals = state.goals.filter((g) => Number(g.namThucHien) === year && Number(g.thangThucHien) === m);
    const totalM = mGoals.length, doneM = mGoals.filter((g) => g.trangThai === 'Đã hoàn thành').length;
    const badgeCls = totalM > 0 && doneM === totalM ? 'month-goal-ratio-badge all-done' : totalM > 0 ? 'month-goal-ratio-badge has-progress' : 'month-goal-ratio-badge';
    headers += `<th class="${isNow ? 'today-col' : ''}"><div class="th-weekday">Tháng ${m}</div><div class="th-date">${pad2(m)}/${year}</div><span class="${badgeCls}">${doneM}/${totalM}</span>${isNow ? '<div><span class="today-pill-tag">Tháng này</span></div>' : ''}</th>`;
  }
  document.getElementById('goalsMatrixHead').innerHTML = `<tr>${headers}</tr>`;

  const activeGroups = getActiveGroupsSorted();
  const rows = [...activeGroups.map((g) => ({ id: g.maNhomCongViec, name: g.tenNhomCongViec, loai: g.loaiCongViec, isUnassigned: false })), { id: '', name: 'Chưa phân nhóm', loai: '', isUnassigned: true }];
  const activeSet = new Set(activeGroups.map((g) => g.maNhomCongViec));
  const tbody = document.getElementById('goalsMatrixBody');

  tbody.innerHTML = rows.map((row) => {
    let cells = '';
    for (let m = 1; m <= 12; m++) {
      const isNow = year === curYear && m === curMonth;
      const cellGoals = state.goals.filter((g) => Number(g.namThucHien) === year && Number(g.thangThucHien) === m && (row.isUnassigned ? !g.nhomCongViec || !activeSet.has(g.nhomCongViec) : g.nhomCongViec === row.id));
      const cards = cellGoals.map((gl) => {
        const st = computeTaskProgressStats(getLinkedTaskIdsOfGoal(gl.maMucTieu));
        const prog = st.total > 0
          ? `<div class="goal-card-progress-mini"><div class="mini-bar-bg"><span class="stacked-seg-done" style="width:${st.donePct.toFixed(1)}%"></span><span class="stacked-seg-doing" style="width:${st.doingPct.toFixed(1)}%"></span><span class="stacked-seg-todo" style="width:${st.todoPct.toFixed(1)}%"></span></div><span>${st.done}/${st.total}</span></div>`
          : '';
        return `
          <div class="task-card goal-card-stacked ${getStatusClass(gl.trangThai)}" draggable="true" data-goal-id="${escapeHtml(gl.maMucTieu)}" title="Click xem/sửa • Kéo thả đổi tháng/nhóm • Chuột phải đổi nhanh trạng thái">
            <div class="goal-card-title">${escapeHtml(gl.tenMucTieu)}</div>
            ${prog}
          </div>
        `;
      }).join('');
      cells += `<td class="calendar-cell ${isNow ? 'today-col' : ''}" data-drop-goal-group="${escapeHtml(row.id)}" data-drop-goal-month="${m}"><div class="task-list">${cards}</div><button type="button" class="cell-add-btn" data-add-goal-group="${escapeHtml(row.id)}" data-add-goal-month="${m}">+ Tạo mục tiêu</button></td>`;
    }
    return `<tr><td class="group-name-cell ${row.isUnassigned ? 'group-unassigned-cell' : ''}"><div>${escapeHtml(row.name)}</div>${!row.isUnassigned ? getGroupTypeBadgeHtml(row.loai) : ''}</td>${cells}</tr>`;
  }).join('');

  bindGoalCardInteractions(tbody, year);
  bindGoalDropZones(tbody);
}

/* ==========================================================================
   KÉO THẢ MỤC TIÊU SANG THÁNG / NHÓM KHÁC (DRAG & DROP)
   ========================================================================== */

let draggedGoalId = null;

function bindGoalCardInteractions(tbody, year) {
  tbody.querySelectorAll('[data-goal-id]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTaskContextMenu();
      const g = state.goals.find((x) => x.maMucTieu === card.dataset.goalId);
      if (g) openGoalModal(g);
    });

    card.addEventListener('contextmenu', (e) => {
      const g = state.goals.find((x) => x.maMucTieu === card.dataset.goalId);
      if (g) openGoalContextMenu(e, g);
    });

    card.addEventListener('dragstart', (e) => {
      closeTaskContextMenu();
      draggedGoalId = card.dataset.goalId;
      e.dataTransfer.setData('text/plain', draggedGoalId);
      e.dataTransfer.effectAllowed = 'move';
      setTimeout(() => card.classList.add('is-dragging'), 0);
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('is-dragging');
      draggedGoalId = null;
      tbody.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });
  });

  tbody.querySelectorAll('[data-add-goal-month]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTaskContextMenu();
      openGoalModal(null, b.dataset.addGoalGroup || '', parseInt(b.dataset.addGoalMonth, 10), year);
    });
  });
}

function bindGoalDropZones(tbody) {
  tbody.querySelectorAll('[data-drop-goal-month]').forEach((zone) => {
    zone.addEventListener('dragover', (e) => {
      if (!draggedGoalId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      zone.classList.add('drag-over');
    });

    zone.addEventListener('dragleave', (e) => {
      if (!zone.contains(e.relatedTarget)) zone.classList.remove('drag-over');
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const goalId = e.dataTransfer.getData('text/plain') || draggedGoalId;
      draggedGoalId = null;
      if (!goalId) return;

      const targetMonth = parseInt(zone.dataset.dropGoalMonth, 10);
      const targetGroup = zone.dataset.dropGoalGroup || '';
      moveGoalToCell(goalId, targetMonth, targetGroup);
    });
  });
}

async function moveGoalToCell(goalId, newMonth, newGroupId) {
  const idx = state.goals.findIndex((g) => g.maMucTieu === goalId);
  if (idx === -1) return;

  const goal = state.goals[idx];
  if (Number(goal.thangThucHien) === newMonth && (goal.nhomCongViec || '') === newGroupId) return;

  const snapGoals = state.goals.map((g) => ({ ...g }));
  const updatedGoal = { ...goal, thangThucHien: newMonth, nhomCongViec: newGroupId };

  state.goals[idx] = updatedGoal;
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveGoal', {
    isEdit: true,
    maMucTieu: updatedGoal.maMucTieu,
    tenMucTieu: updatedGoal.tenMucTieu,
    moTa: updatedGoal.moTa || '',
    nhomCongViec: updatedGoal.nhomCongViec,
    thangThucHien: updatedGoal.thangThucHien,
    namThucHien: updatedGoal.namThucHien,
    trangThai: updatedGoal.trangThai
  }, false);
  setSyncStatus(-1);

  if (!res || !res.success) { state.goals = snapGoals; renderCurrentPage(); return; }
  if (res.goal) {
    const newIdx = state.goals.findIndex((g) => g.maMucTieu === goalId);
    if (newIdx !== -1) state.goals[newIdx] = res.goal;
  }
}

/* ==========================================================================
   MENU CHUỘT PHẢI ĐỔI NHANH TRẠNG THÁI MỤC TIÊU
   ========================================================================== */

function openGoalContextMenu(event, goal) {
  event.preventDefault();
  event.stopPropagation();
  closeTaskContextMenu();

  const allStatuses = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[goal.trangThai] || allStatuses;

  const menu = document.createElement('div');
  menu.className = 'task-context-menu';
  menu.innerHTML = `
    <div class="ctx-header">Đổi nhanh trạng thái mục tiêu</div>
    ${allStatuses.map((st) => {
      const isCurrent = goal.trangThai === st;
      const isAllowed = allowed.includes(st);
      return `<button type="button" class="ctx-item ${isCurrent ? 'is-current' : ''}" data-ctx-goal-status="${st}" ${!isAllowed || isCurrent ? 'disabled' : ''}><span class="ctx-item-left"><span class="task-status-icon">${getStatusIconSvg(st)}</span><span>${st}</span></span>${isCurrent ? '<span class="ctx-current-badge">Hiện tại</span>' : ''}</button>`;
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

  menu.querySelectorAll('[data-ctx-goal-status]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextStatus = btn.dataset.ctxGoalStatus;
      closeTaskContextMenu();
      quickUpdateGoalStatus(goal, nextStatus);
    });
  });
}

async function quickUpdateGoalStatus(goal, nextStatus) {
  if (goal.trangThai === nextStatus) return;
  const snapGoals = state.goals.map((g) => ({ ...g }));
  const idx = state.goals.findIndex((g) => g.maMucTieu === goal.maMucTieu);
  if (idx === -1) return;

  state.goals[idx] = { ...state.goals[idx], trangThai: nextStatus };
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveGoal', {
    isEdit: true,
    maMucTieu: goal.maMucTieu,
    tenMucTieu: goal.tenMucTieu,
    moTa: goal.moTa || '',
    nhomCongViec: goal.nhomCongViec || '',
    thangThucHien: goal.thangThucHien,
    namThucHien: goal.namThucHien,
    trangThai: nextStatus
  }, false);
  setSyncStatus(-1);

  if (!res || !res.success) { state.goals = snapGoals; renderCurrentPage(); return; }
  if (res.goal) {
    const newIdx = state.goals.findIndex((g) => g.maMucTieu === goal.maMucTieu);
    if (newIdx !== -1) state.goals[newIdx] = res.goal;
  }
}

/* ==========================================================================
   POPUP MỤC TIÊU NĂM
   ========================================================================== */

function openGoalModal(goal = null, defaultGroupId = '', defaultMonth = 1, defaultYear = getVietnamNow().getFullYear()) {
  state.editingGoal = goal;
  document.getElementById('goalModalError').classList.add('hidden');
  document.getElementById('inlineNewTaskBox').classList.add('hidden');
  document.getElementById('goalTaskSearchInput').value = '';

  const yr = goal ? Number(goal.namThucHien) : Number(defaultYear);
  const mo = goal ? goal.thangThucHien : defaultMonth;
  populateGoalYearDropdown(yr);
  document.getElementById('goalMonthSelect').value = String(mo);
  document.getElementById('goalYearSelect').value = String(yr);
  document.getElementById('goalTasksYearLabel').textContent = `Năm ${yr}`;

  const matchedGroup = state.groups.find((g) => g.maNhomCongViec === (goal ? goal.nhomCongViec : defaultGroupId));
  document.getElementById('selectedGoalGroupId').value = matchedGroup ? matchedGroup.maNhomCongViec : '';
  document.getElementById('goalGroupSearchInput').value = matchedGroup ? matchedGroup.tenNhomCongViec : '';

  if (goal) {
    document.getElementById('goalModalTitle').textContent = 'Chi tiết & Chỉnh sửa mục tiêu năm';
    document.getElementById('goalCode').value = goal.maMucTieu;
    document.getElementById('goalTitle').value = goal.tenMucTieu;
    document.getElementById('goalDesc').value = goal.moTa || '';
    state.goalModalBaseStatus = goal.trangThai; state.goalModalSelectedStatus = goal.trangThai;
    state.goalLinkedTaskIds = [...getLinkedTaskIdsOfGoal(goal.maMucTieu)];
    document.getElementById('btnDeleteGoal').classList.remove('hidden');
  } else {
    document.getElementById('goalModalTitle').textContent = 'Tạo mục tiêu năm mới';
    document.getElementById('goalCode').value = generatePreviewCode('MT');
    document.getElementById('goalTitle').value = ''; document.getElementById('goalDesc').value = '';
    state.goalModalBaseStatus = 'Chưa thực hiện'; state.goalModalSelectedStatus = 'Chưa thực hiện';
    state.goalLinkedTaskIds = [];
    document.getElementById('btnDeleteGoal').classList.add('hidden');
  }

  renderGoalStatusButtons(); renderGoalLinkedTasksAndProgress();
  document.getElementById('goalModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('goalTitle').focus(), 40);
}

function closeGoalModal() {
  document.getElementById('goalModal').classList.add('hidden');
  document.getElementById('goalGroupSuggestions').classList.add('hidden');
  document.getElementById('goalTaskSuggestions').classList.add('hidden');
}

function renderGoalStatusButtons() {
  const all = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[state.goalModalBaseStatus] || all;
  const wrap = document.getElementById('goalStatusButtonsGroup');
  wrap.innerHTML = all.map((st) => `<button type="button" class="status-option-btn ${state.goalModalSelectedStatus === st ? (st === 'Chưa thực hiện' ? 'active-todo' : st === 'Đang thực hiện' ? 'active-doing' : 'active-done') : ''}" data-goal-status-val="${st}" ${!allowed.includes(st) ? 'disabled' : ''}>${st}</button>`).join('');
  wrap.querySelectorAll('[data-goal-status-val]').forEach((b) => b.addEventListener('click', () => {
    state.goalModalSelectedStatus = b.dataset.goalStatusVal;
    if (!state.editingGoal) state.goalModalBaseStatus = b.dataset.goalStatusVal === 'Đã hoàn thành' ? 'Đang thực hiện' : 'Chưa thực hiện';
    renderGoalStatusButtons();
  }));
  document.getElementById('goalStatusRuleHint').textContent = state.goalModalBaseStatus === 'Chưa thực hiện' ? 'Có thể chuyển sang "Đang thực hiện".' : state.goalModalBaseStatus === 'Đang thực hiện' ? 'Có thể chuyển sang "Đã hoàn thành" hoặc "Chưa thực hiện".' : 'Chỉ có thể chuyển về "Đang thực hiện".';
}

function renderGoalLinkedTasksAndProgress() {
  const st = computeTaskProgressStats(state.goalLinkedTaskIds);
  document.getElementById('goalProgressSummaryText').textContent = `${st.total} công việc (Hoàn thành ${st.done}/${st.total})`;
  document.getElementById('goalStackedBar').innerHTML = st.total ? `<div class="stacked-seg-todo" style="width:${st.todoPct.toFixed(1)}%"></div><div class="stacked-seg-doing" style="width:${st.doingPct.toFixed(1)}%"></div><div class="stacked-seg-done" style="width:${st.donePct.toFixed(1)}%"></div>` : '';
  document.getElementById('goalStackedLegend').innerHTML = `<span class="stacked-legend-chip"><i class="dot dot-todo"></i> Chưa thực hiện: ${st.todo} (${st.todoPct.toFixed(1)}%)</span><span class="stacked-legend-chip"><i class="dot dot-doing"></i> Đang thực hiện: ${st.doing} (${st.doingPct.toFixed(1)}%)</span><span class="stacked-legend-chip"><i class="dot dot-done"></i> Đã hoàn thành: ${st.done} (${st.donePct.toFixed(1)}%)</span>`;

  const listEl = document.getElementById('goalLinkedTasksList');
  const tasks = state.goalLinkedTaskIds.map((id) => state.tasks.find((t) => t.maCongViec === id)).filter(Boolean);
  if (!tasks.length) { listEl.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:6px 2px;">Chưa có công việc nào gắn với mục tiêu này.</div>`; return; }

  listEl.innerHTML = tasks.map((t) => `<div class="linked-task-row"><div class="linked-task-info"><span class="linked-task-title">${escapeHtml(t.tenCongViec)}</span><div class="linked-task-meta"><span>Ngày: <strong>${escapeHtml(t.ngayThucHien)}</strong></span><span class="stat-pill ${t.trangThai === 'Đã hoàn thành' ? 'pill-done' : t.trangThai === 'Đang thực hiện' ? 'pill-doing' : 'pill-todo'}">${escapeHtml(t.trangThai)}</span></div></div><button type="button" class="btn-unlink" data-unlink-task="${escapeHtml(t.maCongViec)}">&times;</button></div>`).join('');
  listEl.querySelectorAll('[data-unlink-task]').forEach((b) => b.addEventListener('click', () => { state.goalLinkedTaskIds = state.goalLinkedTaskIds.filter((id) => id !== b.dataset.unlinkTask); renderGoalLinkedTasksAndProgress(); }));
}

function setupGoalGroupAutocomplete() {
  const input = document.getElementById('goalGroupSearchInput'), hid = document.getElementById('selectedGoalGroupId'), dd = document.getElementById('goalGroupSuggestions');
  const render = (kw) => {
    const q = kw.trim().toLowerCase();
    const list = getActiveGroupsSorted().filter((g) => g.tenNhomCongViec.toLowerCase().includes(q));
    dd.innerHTML = `<div class="suggestion-item" data-goal-gid="" data-goal-gname=""><span style="font-style:italic;color:#64748b;">-- Không chọn nhóm (Chưa phân nhóm) --</span></div>` + list.map((g) => `<div class="suggestion-item" data-goal-gid="${escapeHtml(g.maNhomCongViec)}" data-goal-gname="${escapeHtml(g.tenNhomCongViec)}"><span>${escapeHtml(g.tenNhomCongViec)}</span>${getGroupTypeBadgeHtml(g.loaiCongViec)}</div>`).join('');
    dd.querySelectorAll('[data-goal-gid]').forEach((it) => it.addEventListener('mousedown', (e) => { e.preventDefault(); hid.value = it.dataset.goalGid; input.value = it.dataset.goalGname; dd.classList.add('hidden'); }));
    dd.classList.remove('hidden');
  };
  input.addEventListener('focus', () => render(''));
  input.addEventListener('input', () => { hid.value = ''; render(input.value); });
  document.addEventListener('click', (e) => { if (!document.getElementById('goalGroupSelectContainer').contains(e.target)) dd.classList.add('hidden'); });
}

function setupGoalTaskAutocomplete() {
  const input = document.getElementById('goalTaskSearchInput'), dd = document.getElementById('goalTaskSuggestions');
  const render = (kw) => {
    const yr = parseInt(document.getElementById('goalYearSelect').value, 10), q = kw.trim().toLowerCase();
    const list = state.tasks.filter((t) => {
      if (state.goalLinkedTaskIds.includes(t.maCongViec)) return false;
      const p = parseTaskDMY(t.ngayThucHien);
      if (!p || p.y !== yr) return false;
      return !q || t.tenCongViec.toLowerCase().includes(q) || t.ngayThucHien.toLowerCase().includes(q) || t.trangThai.toLowerCase().includes(q);
    });
    dd.innerHTML = !list.length ? `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không có công việc phù hợp trong năm ${yr}</div>` : list.slice(0, 25).map((t) => `<div class="suggestion-item suggestion-item-stacked" data-pick-task="${escapeHtml(t.maCongViec)}"><div class="sug-main-title">${escapeHtml(t.tenCongViec)}</div><div class="sug-sub-row"><span>${escapeHtml(t.ngayThucHien)}</span><span class="stat-pill ${t.trangThai === 'Đã hoàn thành' ? 'pill-done' : t.trangThai === 'Đang thực hiện' ? 'pill-doing' : 'pill-todo'}">${escapeHtml(t.trangThai)}</span></div></div>`).join('');
    dd.querySelectorAll('[data-pick-task]').forEach((it) => it.addEventListener('mousedown', (e) => { e.preventDefault(); state.goalLinkedTaskIds.push(it.dataset.pickTask); renderGoalLinkedTasksAndProgress(); input.value = ''; dd.classList.add('hidden'); }));
    dd.classList.remove('hidden');
  };
  input.addEventListener('focus', () => render(input.value));
  input.addEventListener('input', () => render(input.value));
  document.addEventListener('click', (e) => { if (!document.getElementById('goalTaskSearchContainer').contains(e.target)) dd.classList.add('hidden'); });
}

function toggleInlineNewTaskBox() {
  const box = document.getElementById('inlineNewTaskBox'), active = getActiveGroupsSorted();
  if (!active.length) { const err = document.getElementById('goalModalError'); err.textContent = 'Cần có ít nhất 1 Nhóm công việc đang sử dụng.'; err.classList.remove('hidden'); return; }
  if (box.classList.contains('hidden')) {
    const yr = parseInt(document.getElementById('goalYearSelect').value, 10), mo = parseInt(document.getElementById('goalMonthSelect').value, 10), now = getVietnamNow();
    document.getElementById('inlineTaskTitle').value = '';
    document.getElementById('inlineTaskDate').value = `${yr}-${pad2(mo)}-${pad2(yr === now.getFullYear() && mo === now.getMonth() + 1 ? now.getDate() : 1)}`;
    const curGrp = document.getElementById('selectedGoalGroupId').value;
    document.getElementById('inlineTaskGroupSelect').innerHTML = active.map((g) => `<option value="${escapeHtml(g.maNhomCongViec)}" ${g.maNhomCongViec === curGrp ? 'selected' : ''}>${escapeHtml(g.tenNhomCongViec)}</option>`).join('');
    box.classList.remove('hidden'); document.getElementById('inlineTaskTitle').focus();
  } else { box.classList.add('hidden'); }
}

async function handleCreateInlineTaskForGoal() {
  const err = document.getElementById('goalModalError'); err.classList.add('hidden');
  const tenCongViec = document.getElementById('inlineTaskTitle').value.trim(), isoDate = document.getElementById('inlineTaskDate').value;
  if (!tenCongViec || !isoDate) { err.textContent = 'Vui lòng nhập tên và ngày thực hiện công việc mới.'; err.classList.remove('hidden'); return; }
  const maCongViec = generatePreviewCode('CV'), ngayThucHien = isoToDmy(isoDate);
  const nhomCongViec = document.getElementById('inlineTaskGroupSelect').value, trangThai = document.getElementById('inlineTaskStatusSelect').value;
  state.tasks.push({ maCongViec, tenCongViec, moTa: '', nhomCongViec, ngayThucHien, trangThai });
  state.goalLinkedTaskIds.push(maCongViec);
  document.getElementById('inlineNewTaskBox').classList.add('hidden'); renderGoalLinkedTasksAndProgress();
  setSyncStatus(1);
  const res = await callApi('saveTask', { isEdit: false, maCongViec, tenCongViec, moTa: '', nhomCongViec, ngayThucHien, trangThai }, false);
  setSyncStatus(-1);
  if (res && res.success && res.task) {
    const idx = state.tasks.findIndex((t) => t.maCongViec === maCongViec); if (idx !== -1) state.tasks[idx] = res.task;
    if (res.task.maCongViec !== maCongViec) { state.goalLinkedTaskIds = state.goalLinkedTaskIds.map((id) => id === maCongViec ? res.task.maCongViec : id); renderGoalLinkedTasksAndProgress(); }
  }
}

async function handleSaveGoalSubmit(e) {
  e.preventDefault();
  const isEdit = Boolean(state.editingGoal), maMucTieu = isEdit ? state.editingGoal.maMucTieu : generatePreviewCode('MT');
  const tenMucTieu = document.getElementById('goalTitle').value.trim(), moTa = document.getElementById('goalDesc').value;
  const thangThucHien = parseInt(document.getElementById('goalMonthSelect').value, 10), namThucHien = parseInt(document.getElementById('goalYearSelect').value, 10);
  const trangThai = state.goalModalSelectedStatus, nhomCongViec = document.getElementById('selectedGoalGroupId').value.trim();
  const taskIds = [...state.goalLinkedTaskIds];
  const snapG = state.goals.map((g) => ({ ...g })), snapL = state.goalTasks.map((l) => ({ ...l }));

  const opt = { maMucTieu, tenMucTieu, moTa, nhomCongViec, thangThucHien, namThucHien, trangThai };
  if (isEdit) { const i = state.goals.findIndex((g) => g.maMucTieu === maMucTieu); if (i !== -1) state.goals[i] = opt; } else { state.goals.push(opt); }
  state.goalTasks = state.goalTasks.filter((l) => l.maMucTieu !== maMucTieu);
  taskIds.forEach((id) => state.goalTasks.push({ maMucTieu, maCongViec: id }));
  closeGoalModal(); renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('saveGoal', { isEdit, maMucTieu, tenMucTieu, moTa, nhomCongViec, thangThucHien, namThucHien, trangThai, taskIds }, false);
  setSyncStatus(-1);
  if (!res || !res.success) { state.goals = snapG; state.goalTasks = snapL; renderCurrentPage(); return; }
  if (res.goal) { const i = state.goals.findIndex((g) => g.maMucTieu === maMucTieu); if (i !== -1) state.goals[i] = res.goal; }
  if (Array.isArray(res.goalTasks)) state.goalTasks = res.goalTasks;
  renderCurrentPage();
}

async function handleDeleteGoalClick() {
  if (!state.editingGoal) return;
  const g = state.editingGoal;
  if (!(await openConfirmPopup({ title: 'Xoá mục tiêu năm', message: `Xoá mục tiêu "${g.tenMucTieu}" và gỡ bỏ các liên kết công việc?`, confirmLabel: 'Xoá mục tiêu' }))) return;
  const snapG = [...state.goals], snapL = [...state.goalTasks];
  state.goals = state.goals.filter((x) => x.maMucTieu !== g.maMucTieu);
  state.goalTasks = state.goalTasks.filter((l) => l.maMucTieu !== g.maMucTieu);
  closeGoalModal(); renderCurrentPage();
  setSyncStatus(1);
  const res = await callApi('deleteGoal', { maMucTieu: g.maMucTieu }, false);
  setSyncStatus(-1);
  if (!res || !res.success) { state.goals = snapG; state.goalTasks = snapL; renderCurrentPage(); }
}

function bindGoalEvents() {
  document.getElementById('btnPrevGoalYear').addEventListener('click', () => { if (state.goalsYear > getVietnamNow().getFullYear() - 5) { state.goalsYear--; renderCurrentPage(); } });
  document.getElementById('btnNextGoalYear').addEventListener('click', () => { if (state.goalsYear < getVietnamNow().getFullYear() + 5) { state.goalsYear++; renderCurrentPage(); } });
  document.getElementById('btnCurrentGoalYear').addEventListener('click', () => { state.goalsYear = getVietnamNow().getFullYear(); renderCurrentPage(); });
  document.getElementById('btnQuickNewGoal').addEventListener('click', () => { const now = getVietnamNow(); openGoalModal(null, '', state.goalsYear === now.getFullYear() ? now.getMonth() + 1 : 1, state.goalsYear); });
  setupGoalGroupAutocomplete(); setupGoalTaskAutocomplete();
  document.getElementById('goalYearSelect').addEventListener('change', () => { document.getElementById('goalTasksYearLabel').textContent = `Năm ${document.getElementById('goalYearSelect').value}`; });
  document.getElementById('btnToggleInlineNewTask').addEventListener('click', toggleInlineNewTaskBox);
  document.getElementById('btnCancelInlineTask').addEventListener('click', () => document.getElementById('inlineNewTaskBox').classList.add('hidden'));
  document.getElementById('btnConfirmInlineTask').addEventListener('click', handleCreateInlineTaskForGoal);
  document.getElementById('btnCloseGoalModal').addEventListener('click', closeGoalModal);
  document.getElementById('btnCancelGoal').addEventListener('click', closeGoalModal);
  document.getElementById('goalForm').addEventListener('submit', handleSaveGoalSubmit);
  document.getElementById('btnDeleteGoal').addEventListener('click', handleDeleteGoalClick);
}