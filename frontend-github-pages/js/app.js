/**
 * MY PLAN - FRONTEND LOGIC (GMT+7)
 */

const STATUS_TRANSITIONS = {
  'Chưa thực hiện': ['Chưa thực hiện', 'Đang thực hiện'],
  'Đang thực hiện': ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'],
  'Đã hoàn thành': ['Đang thực hiện', 'Đã hoàn thành']
};

const WEEKDAY_NAMES = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy'
];

const PIE_PALETTE = [
  '#2563eb',
  '#06b6d4',
  '#0ea5e9',
  '#6366f1',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ec4899'
];

const TYPE_COLORS = {
  'Cá nhân': '#06b6d4',
  'Công ty': '#2563eb'
};

const initNowVN = getVietnamNow();

const state = {
  user: null,
  groups: [],
  tasks: [],
  goals: [],
  goalTasks: [],                          // [{ maMucTieu, maCongViec }]
  activePage: 'calendar',                 // Sau đăng nhập mặc định vào Lịch Tuần hiện tại
  calendarMode: 'week',
  anchorDate: initNowVN,
  goalsYear: initNowVN.getFullYear(),     // Năm đang xem tại trang Mục tiêu năm
  heatmapYear: initNowVN.getFullYear(),   // Năm đang xem tại trang Thống kê (mặc định Năm hiện tại)
  heatmapGroupFilter: 'ALL',
  pieScope: 'month',
  pieMonth: initNowVN.getMonth() + 1,

  // Trạng thái Popup Công việc
  editingTask: null,
  currentModalBaseStatus: 'Chưa thực hiện',
  currentModalSelectedStatus: 'Chưa thực hiện',
  taskSelectedGoalIds: [],

  // Trạng thái Popup Mục tiêu năm
  editingGoal: null,
  goalModalBaseStatus: 'Chưa thực hiện',
  goalModalSelectedStatus: 'Chưa thực hiện',
  goalLinkedTaskIds: [],

  // Trạng thái Popup Nhóm
  editingGroup: null,
  pendingSyncCount: 0
};

let confirmResolver = null;
let codeSeqCounter = 0;

/* ==========================================================================
   TIỆN ÍCH THỜI GIAN GMT+7 & POPUP CONFIRM TUỲ CHỈNH
   ========================================================================== */

function getVietnamNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 7 * 3600000);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatDateDMY(date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function dmyToIso(dmy) {
  const parts = String(dmy || '').split('/');
  if (parts.length !== 3) return '';
  return `${parts[2]}-${pad2(parts[1])}-${pad2(parts[0])}`;
}

function isoToDmy(iso) {
  const parts = String(iso || '').split('-');
  if (parts.length !== 3) return '';
  return `${pad2(parts[2])}/${pad2(parts[1])}/${parts[0]}`;
}

function parseTaskDMY(dmyStr) {
  const parts = String(dmyStr || '').split('/');
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const y = parseInt(parts[2], 10);
  if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
  return { d, m, y };
}

function getYearFromIsoDate(isoStr) {
  const parts = String(isoStr || '').split('-');
  const y = parseInt(parts[0], 10);
  return isNaN(y) ? getVietnamNow().getFullYear() : y;
}

function generatePreviewCode(prefix) {
  const d = new Date(getVietnamNow().getTime() + (codeSeqCounter++ % 5) * 1000);
  const stamp =
    d.getFullYear().toString() +
    pad2(d.getMonth() + 1) +
    pad2(d.getDate()) +
    pad2(d.getHours()) +
    pad2(d.getMinutes()) +
    pad2(d.getSeconds());
  return `${prefix}-${stamp}`;
}

function getMondayOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function updateLiveClock() {
  const d = getVietnamNow();
  const str = `${formatDateDMY(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const clockEl = document.getElementById('currentClock');
  if (clockEl) clockEl.textContent = str;
}

function setSyncStatus(delta) {
  state.pendingSyncCount = Math.max(0, state.pendingSyncCount + delta);
  const badge = document.getElementById('syncIndicator');
  if (badge) {
    badge.classList.toggle('hidden', state.pendingSyncCount === 0);
  }
}

function openConfirmPopup({ title, message, confirmLabel = 'Xác nhận xoá' }) {
  document.getElementById('confirmModalTitle').textContent = title || 'Xác nhận xoá';
  document.getElementById('confirmModalMessage').textContent = message || '';
  document.getElementById('btnConfirmAccept').textContent = confirmLabel;
  document.getElementById('confirmModal').classList.remove('hidden');

  return new Promise((resolve) => {
    confirmResolver = resolve;
  });
}

function closeConfirmPopup(result) {
  document.getElementById('confirmModal').classList.add('hidden');
  if (confirmResolver) {
    const fn = confirmResolver;
    confirmResolver = null;
    fn(Boolean(result));
  }
}

/* ==========================================================================
   KHỞI TẠO & XÁC THỰC ĐĂNG NHẬP
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  updateLiveClock();
  setInterval(updateLiveClock, 10000);

  setInterval(() => {
    const token = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
    if (token && state.user) {
      callApi('verifySession', {}, false);
    }
  }, 20 * 60 * 1000);

  initPieMonthOptions();
  initGoalMonthAndYearOptions();
  bindEvents();
  prefillRememberedCredentials();

  window.addEventListener('session-expired', () => {
    showLoginScreen();
  });

  const existingToken = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
  if (existingToken) {
    const res = await callApi('getInitData', {});
    if (res && res.success) {
      enterWorkspace(res);
      return;
    }
  }
  showLoginScreen();
});

function initPieMonthOptions() {
  const monthSelect = document.getElementById('pieMonthSelect');
  if (!monthSelect) return;
  let html = '';
  for (let m = 1; m <= 12; m++) {
    html += `<option value="${m}" ${m === state.pieMonth ? 'selected' : ''}>Tháng ${m}</option>`;
  }
  monthSelect.innerHTML = html;
}

function initGoalMonthAndYearOptions() {
  const mSelect = document.getElementById('goalMonthSelect');
  if (mSelect) {
    let mHtml = '';
    for (let m = 1; m <= 12; m++) {
      mHtml += `<option value="${m}">Tháng ${m}</option>`;
    }
    mSelect.innerHTML = mHtml;
  }
  populateGoalYearDropdown(getVietnamNow().getFullYear());
}

/**
 * Năm thực hiện Mục tiêu: 5 năm trước năm hiện tại đến 5 năm sau năm hiện tại
 */
function populateGoalYearDropdown(selectedYear) {
  const ySelect = document.getElementById('goalYearSelect');
  if (!ySelect) return;
  const currentYear = getVietnamNow().getFullYear();
  const minYear = Math.min(currentYear - 5, selectedYear);
  const maxYear = Math.max(currentYear + 5, selectedYear);

  let yHtml = '';
  for (let y = minYear; y <= maxYear; y++) {
    yHtml += `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>Năm ${y}</option>`;
  }
  ySelect.innerHTML = yHtml;
}

function prefillRememberedCredentials() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved.expiresAt || Date.now() > saved.expiresAt) {
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
      return;
    }
    document.getElementById('loginUsername').value = saved.u || '';
    document.getElementById('loginPassword').value = atob(saved.p || '');
    document.getElementById('rememberMe').checked = true;
  } catch (e) {
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
  }
}

function showLoginScreen() {
  state.user = null;
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
  prefillRememberedCredentials();
}

function enterWorkspace(initData) {
  state.user = initData.user;
  state.groups = initData.groups || [];
  state.tasks = initData.tasks || [];
  state.goals = initData.goals || [];
  state.goalTasks = initData.goalTasks || [];

  const uname = state.user.tenDangNhap || 'U';
  document.getElementById('currentUserBadge').textContent = uname;
  const avatarEl = document.getElementById('userAvatarChar');
  if (avatarEl) avatarEl.textContent = uname.charAt(0).toUpperCase();

  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  populateHeatmapGroupFilter();
  switchPage('calendar');
}

function populateHeatmapGroupFilter() {
  const select = document.getElementById('heatmapGroupFilter');
  if (!select) return;
  const sorted = getAllGroupsSorted();
  const prevVal = state.heatmapGroupFilter;

  let html = '<option value="ALL">Tất cả</option>';
  sorted.forEach((g) => {
    html += `<option value="${escapeHtml(g.maNhomCongViec)}">${escapeHtml(g.tenNhomCongViec)}</option>`;
  });
  select.innerHTML = html;

  const exists = prevVal === 'ALL' || sorted.some((g) => g.maNhomCongViec === prevVal);
  state.heatmapGroupFilter = exists ? prevVal : 'ALL';
  select.value = state.heatmapGroupFilter;
}

/* ==========================================================================
   GẮN SỰ KIỆN GIAO DIỆN
   ========================================================================== */

function bindEvents() {
  // Custom Confirm Popup
  document.getElementById('btnConfirmCancel').addEventListener('click', () => closeConfirmPopup(false));
  document.getElementById('btnConfirmAccept').addEventListener('click', () => closeConfirmPopup(true));

  // Đăng nhập
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('loginError');
    errBox.classList.add('hidden');

    const tenDangNhap = document.getElementById('loginUsername').value.trim();
    const matKhau = document.getElementById('loginPassword').value;
    const remember = document.getElementById('rememberMe').checked;

    const res = await callApi('login', { tenDangNhap, matKhau });
    if (!res.success) {
      errBox.textContent = res.message || 'Đăng nhập thất bại.';
      errBox.classList.remove('hidden');
      return;
    }

    localStorage.setItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN, res.token);

    if (remember) {
      const expiresAt = Date.now() + APP_CONFIG.REMEMBER_DAYS * 24 * 60 * 60 * 1000;
      localStorage.setItem(
        APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED,
        JSON.stringify({ u: tenDangNhap, p: btoa(matKhau), expiresAt })
      );
    } else {
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
    }

    const initRes = await callApi('getInitData', {});
    if (initRes.success) {
      enterWorkspace(initRes);
    }
  });

  // Đăng xuất
  document.getElementById('btnLogout').addEventListener('click', async () => {
    await callApi('logout', {});
    localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
    showLoginScreen();
  });

  // Menu trái
  document.getElementById('btnToggleSidebar').addEventListener('click', () => {
    document.getElementById('leftSidebar').classList.toggle('collapsed');
  });

  document.getElementById('brandHome').addEventListener('click', () => {
    switchPage('calendar');
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchPage(btn.dataset.page);
    });
  });

  // Trang Mục tiêu năm: Điều hướng năm & nút Tạo mục tiêu
  document.getElementById('btnPrevGoalYear').addEventListener('click', () => {
    const minAllowed = getVietnamNow().getFullYear() - 5;
    if (state.goalsYear > minAllowed) {
      state.goalsYear -= 1;
      renderGoalsPage();
    }
  });

  document.getElementById('btnNextGoalYear').addEventListener('click', () => {
    const maxAllowed = getVietnamNow().getFullYear() + 5;
    if (state.goalsYear < maxAllowed) {
      state.goalsYear += 1;
      renderGoalsPage();
    }
  });

  document.getElementById('btnCurrentGoalYear').addEventListener('click', () => {
    state.goalsYear = getVietnamNow().getFullYear();
    renderGoalsPage();
  });

  document.getElementById('btnQuickNewGoal').addEventListener('click', () => {
    const now = getVietnamNow();
    const defaultMonth = state.goalsYear === now.getFullYear() ? now.getMonth() + 1 : 1;
    openGoalModal(null, '', defaultMonth, state.goalsYear);
  });

  // Lịch Tuần / Tháng
  document.getElementById('btnViewWeek').addEventListener('click', () => {
    state.calendarMode = 'week';
    document.getElementById('btnViewWeek').classList.add('active');
    document.getElementById('btnViewMonth').classList.remove('active');
    renderCalendarPage();
  });

  document.getElementById('btnViewMonth').addEventListener('click', () => {
    state.calendarMode = 'month';
    document.getElementById('btnViewMonth').classList.add('active');
    document.getElementById('btnViewWeek').classList.remove('active');
    renderCalendarPage();
  });

  document.getElementById('btnPrevPeriod').addEventListener('click', () => {
    const d = new Date(state.anchorDate);
    if (state.calendarMode === 'week') d.setDate(d.getDate() - 7);
    else d.setMonth(d.getMonth() - 1);
    state.anchorDate = d;
    renderCalendarPage();
  });

  document.getElementById('btnNextPeriod').addEventListener('click', () => {
    const d = new Date(state.anchorDate);
    if (state.calendarMode === 'week') d.setDate(d.getDate() + 7);
    else d.setMonth(d.getMonth() + 1);
    state.anchorDate = d;
    renderCalendarPage();
  });

  document.getElementById('btnToday').addEventListener('click', () => {
    state.anchorDate = getVietnamNow();
    renderCalendarPage();
  });

  document.getElementById('btnRefreshData').addEventListener('click', async () => {
    const res = await callApi('getInitData', {});
    if (res.success) {
      state.groups = res.groups || [];
      state.tasks = res.tasks || [];
      state.goals = res.goals || [];
      state.goalTasks = res.goalTasks || [];
      populateHeatmapGroupFilter();
      renderCurrentPage();
    }
  });

  // Thống kê
  document.getElementById('btnPrevYear').addEventListener('click', () => {
    state.heatmapYear -= 1;
    renderStatsPage();
  });

  document.getElementById('btnNextYear').addEventListener('click', () => {
    state.heatmapYear += 1;
    renderStatsPage();
  });

  document.getElementById('heatmapGroupFilter').addEventListener('change', (e) => {
    state.heatmapGroupFilter = e.target.value;
    renderDayMonthHeatmap(state.heatmapYear);
  });

  document.getElementById('pieScopeSelect').addEventListener('change', (e) => {
    state.pieScope = e.target.value;
    document.getElementById('pieMonthSelect').classList.toggle('hidden', state.pieScope !== 'month');
    renderBothPieCharts();
  });

  document.getElementById('pieMonthSelect').addEventListener('change', (e) => {
    state.pieMonth = parseInt(e.target.value, 10);
    renderBothPieCharts();
  });

  // Popup Công việc & chọn Mục tiêu trong Công việc
  setupGroupAutocomplete();
  setupTaskGoalAutocomplete();
  document.getElementById('taskDate').addEventListener('change', () => {
    const yr = getYearFromIsoDate(document.getElementById('taskDate').value);
    document.getElementById('taskGoalYearHint').textContent = yr;
    // Giữ lại các mục tiêu khớp với năm thực hiện mới
    state.taskSelectedGoalIds = state.taskSelectedGoalIds.filter((gid) => {
      const g = state.goals.find((item) => item.maMucTieu === gid);
      return g && Number(g.namThucHien) === yr;
    });
    renderTaskSelectedGoalChips();
  });
  document.getElementById('btnCloseTaskModal').addEventListener('click', closeTaskModal);
  document.getElementById('btnCancelTask').addEventListener('click', closeTaskModal);
  document.getElementById('taskForm').addEventListener('submit', handleSaveTaskSubmit);
  document.getElementById('btnDeleteTask').addEventListener('click', handleDeleteTaskClick);

  // Popup Mục tiêu năm & Tìm kiếm / Tạo mới Công việc trực thuộc Mục tiêu
  setupGoalGroupAutocomplete();
  setupGoalTaskAutocomplete();
  document.getElementById('goalYearSelect').addEventListener('change', () => {
    const yr = parseInt(document.getElementById('goalYearSelect').value, 10);
    document.getElementById('goalTasksYearLabel').textContent = `Năm ${yr}`;
  });
  document.getElementById('btnToggleInlineNewTask').addEventListener('click', toggleInlineNewTaskBox);
  document.getElementById('btnCancelInlineTask').addEventListener('click', () => {
    document.getElementById('inlineNewTaskBox').classList.add('hidden');
  });
  document.getElementById('btnConfirmInlineTask').addEventListener('click', handleCreateInlineTaskForGoal);
  document.getElementById('btnCloseGoalModal').addEventListener('click', closeGoalModal);
  document.getElementById('btnCancelGoal').addEventListener('click', closeGoalModal);
  document.getElementById('goalForm').addEventListener('submit', handleSaveGoalSubmit);
  document.getElementById('btnDeleteGoal').addEventListener('click', handleDeleteGoalClick);

  // Popup Nhóm công việc
  document.getElementById('btnOpenNewGroup').addEventListener('click', () => openGroupModal(null));
  document.getElementById('btnCloseGroupModal').addEventListener('click', closeGroupModal);
  document.getElementById('btnCancelGroup').addEventListener('click', closeGroupModal);
  document.getElementById('groupForm').addEventListener('submit', handleSaveGroupSubmit);
  document.getElementById('btnDeleteGroupInModal').addEventListener('click', () => {
    if (state.editingGroup) handleDeleteGroup(state.editingGroup);
  });
}

function switchPage(page) {
  state.activePage = page;
  document.querySelectorAll('.nav-item').forEach((b) => {
    b.classList.toggle('active', b.dataset.page === page);
  });

  document.getElementById('pageGoals').classList.toggle('hidden', page !== 'goals');
  document.getElementById('pageCalendar').classList.toggle('hidden', page !== 'calendar');
  document.getElementById('pageStats').classList.toggle('hidden', page !== 'stats');
  document.getElementById('pageGroups').classList.toggle('hidden', page !== 'groups');

  renderCurrentPage();
}

function renderCurrentPage() {
  if (state.activePage === 'goals') renderGoalsPage();
  else if (state.activePage === 'calendar') renderCalendarPage();
  else if (state.activePage === 'stats') renderStatsPage();
  else if (state.activePage === 'groups') renderGroupsPage();
}

/* ==========================================================================
   TIỆN ÍCH CHUNG CHO NHÓM, TRẠNG THÁI & TIẾN ĐỘ MỤC TIÊU
   ========================================================================== */

function getActiveGroupsSorted() {
  return state.groups
    .filter((g) => g.trangThaiSuDung === true)
    .sort((a, b) => {
      if (a.thuTuHienThi !== b.thuTuHienThi) return a.thuTuHienThi - b.thuTuHienThi;
      return a.tenNhomCongViec.localeCompare(b.tenNhomCongViec, 'vi');
    });
}

function getAllGroupsSorted() {
  return [...state.groups].sort((a, b) => {
    if (a.thuTuHienThi !== b.thuTuHienThi) return a.thuTuHienThi - b.thuTuHienThi;
    return a.tenNhomCongViec.localeCompare(b.tenNhomCongViec, 'vi');
  });
}

function getStatusClass(status) {
  if (status === 'Đang thực hiện') return 'status-doing';
  if (status === 'Đã hoàn thành') return 'status-done';
  return 'status-todo';
}

function getGroupTypeBadgeHtml(loai) {
  const isCompany = loai === 'Công ty';
  return `<span class="group-type-mini ${isCompany ? 'type-company' : 'type-personal'}">${escapeHtml(loai || 'Cá nhân')}</span>`;
}

/**
 * Tính số lượng & tỷ lệ % Chưa thực hiện / Đang thực hiện / Đã hoàn thành của một danh sách mã công việc
 */
function computeTaskProgressStats(taskIds) {
  const taskMap = {};
  state.tasks.forEach((t) => {
    taskMap[t.maCongViec] = t;
  });

  let todo = 0;
  let doing = 0;
  let done = 0;

  taskIds.forEach((id) => {
    const t = taskMap[id];
    if (!t) return;
    if (t.trangThai === 'Đã hoàn thành') done += 1;
    else if (t.trangThai === 'Đang thực hiện') doing += 1;
    else todo += 1;
  });

  const total = todo + doing + done;
  const todoPct = total > 0 ? (todo / total) * 100 : 0;
  const doingPct = total > 0 ? (doing / total) * 100 : 0;
  const donePct = total > 0 ? (done / total) * 100 : 0;

  return { total, todo, doing, done, todoPct, doingPct, donePct };
}

function getLinkedTaskIdsOfGoal(maMucTieu) {
  return state.goalTasks
    .filter((lk) => lk.maMucTieu === maMucTieu)
    .map((lk) => lk.maCongViec);
}

function getLinkedGoalIdsOfTask(maCongViec) {
  return state.goalTasks
    .filter((lk) => lk.maCongViec === maCongViec)
    .map((lk) => lk.maMucTieu);
}

/* ==========================================================================
   TRANG MỤC TIÊU NĂM (12 THÁNG x NHÓM CÔNG VIỆC, CỘT THÁNG HIỆN TẠI VÀNG NHẠT)
   ========================================================================== */

function renderGoalsPage() {
  const year = state.goalsYear;
  const nowVN = getVietnamNow();
  const curYear = nowVN.getFullYear();
  const curMonth = nowVN.getMonth() + 1;

  document.getElementById('goalYearTitle').textContent = `Mục tiêu năm ${year}`;

  const thead = document.getElementById('goalsMatrixHead');
  const tbody = document.getElementById('goalsMatrixBody');

  let monthHeaders = '<th class="group-col-header">Nhóm công việc</th>';
  for (let m = 1; m <= 12; m++) {
    const isCurrentMonthCol = year === curYear && m === curMonth;
    monthHeaders += `
      <th class="${isCurrentMonthCol ? 'today-col' : ''}">
        <div class="th-weekday">Tháng ${m}</div>
        <div class="th-date">${pad2(m)}/${year}</div>
        ${isCurrentMonthCol ? '<span class="today-pill-tag">Tháng này</span>' : ''}
      </th>
    `;
  }
  thead.innerHTML = `<tr>${monthHeaders}</tr>`;

  const activeGroups = getActiveGroupsSorted();
  // Thêm dòng "Chưa phân nhóm" ở cuối vì NhomCongViec của Mục tiêu là không bắt buộc
  const matrixRows = [
    ...activeGroups.map((g) => ({
      id: g.maNhomCongViec,
      name: g.tenNhomCongViec,
      loai: g.loaiCongViec,
      isUnassigned: false
    })),
    {
      id: '',
      name: 'Chưa phân nhóm',
      loai: '',
      isUnassigned: true
    }
  ];

  const activeGroupIdsSet = new Set(activeGroups.map((g) => g.maNhomCongViec));

  tbody.innerHTML = matrixRows
    .map((row) => {
      let cellsHtml = '';
      for (let m = 1; m <= 12; m++) {
        const isCurrentMonthCol = year === curYear && m === curMonth;

        const cellGoals = state.goals.filter((gl) => {
          if (Number(gl.namThucHien) !== year || Number(gl.thangThucHien) !== m) return false;
          if (row.isUnassigned) {
            return !gl.nhomCongViec || !activeGroupIdsSet.has(gl.nhomCongViec);
          }
          return gl.nhomCongViec === row.id;
        });

        const goalsCardsHtml = cellGoals
          .map((gl) => {
            const linkedIds = getLinkedTaskIdsOfGoal(gl.maMucTieu);
            const st = computeTaskProgressStats(linkedIds);
            const progressHtml =
              st.total > 0
                ? `
                  <div class="goal-card-progress-mini">
                    <div class="mini-bar-bg">
                      <span class="stacked-seg-done" style="width:${st.donePct.toFixed(1)}%"></span>
                      <span class="stacked-seg-doing" style="width:${st.doingPct.toFixed(1)}%"></span>
                      <span class="stacked-seg-todo" style="width:${st.todoPct.toFixed(1)}%"></span>
                    </div>
                    <span>${st.done}/${st.total}</span>
                  </div>
                `
                : '';

            return `
              <div class="task-card ${getStatusClass(gl.trangThai)}" data-goal-id="${escapeHtml(gl.maMucTieu)}">
                <div>${escapeHtml(gl.tenMucTieu)}</div>
                ${progressHtml}
              </div>
            `;
          })
          .join('');

        cellsHtml += `
          <td class="calendar-cell ${isCurrentMonthCol ? 'today-col' : ''}">
            <div class="task-list">${goalsCardsHtml}</div>
            <button
              type="button"
              class="cell-add-btn"
              data-add-goal-group="${escapeHtml(row.id)}"
              data-add-goal-month="${m}"
            >
              + Tạo mục tiêu
            </button>
          </td>
        `;
      }

      return `
        <tr>
          <td class="group-name-cell ${row.isUnassigned ? 'group-unassigned-cell' : ''}">
            <div>${escapeHtml(row.name)}</div>
            ${!row.isUnassigned ? getGroupTypeBadgeHtml(row.loai) : ''}
          </td>
          ${cellsHtml}
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('[data-goal-id]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      const goal = state.goals.find((g) => g.maMucTieu === card.dataset.goalId);
      if (goal) openGoalModal(goal);
    });
  });

  tbody.querySelectorAll('[data-add-goal-month]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openGoalModal(
        null,
        btn.dataset.addGoalGroup || '',
        parseInt(btn.dataset.addGoalMonth, 10),
        year
      );
    });
  });
}

/* ==========================================================================
   POPUP MỤC TIÊU NĂM (THANH TIẾN ĐỘ + THÊM/TẠO MỚI CÔNG VIỆC TRỰC THUỘC)
   ========================================================================== */

function openGoalModal(goal = null, defaultGroupId = '', defaultMonth = 1, defaultYear = getVietnamNow().getFullYear()) {
  state.editingGoal = goal;
  document.getElementById('goalModalError').classList.add('hidden');
  document.getElementById('inlineNewTaskBox').classList.add('hidden');
  document.getElementById('goalTaskSearchInput').value = '';

  if (goal) {
    document.getElementById('goalModalTitle').textContent = 'Chi tiết & Chỉnh sửa mục tiêu năm';
    document.getElementById('goalCode').value = goal.maMucTieu;
    document.getElementById('goalTitle').value = goal.tenMucTieu;
    document.getElementById('goalDesc').value = goal.moTa || '';

    populateGoalYearDropdown(Number(goal.namThucHien));
    document.getElementById('goalMonthSelect').value = String(goal.thangThucHien);
    document.getElementById('goalYearSelect').value = String(goal.namThucHien);
    document.getElementById('goalTasksYearLabel').textContent = `Năm ${goal.namThucHien}`;

    const matchedGroup = state.groups.find((g) => g.maNhomCongViec === goal.nhomCongViec);
    document.getElementById('selectedGoalGroupId').value = matchedGroup ? matchedGroup.maNhomCongViec : '';
    document.getElementById('goalGroupSearchInput').value = matchedGroup ? matchedGroup.tenNhomCongViec : '';

    state.goalModalBaseStatus = goal.trangThai;
    state.goalModalSelectedStatus = goal.trangThai;
    state.goalLinkedTaskIds = [...getLinkedTaskIdsOfGoal(goal.maMucTieu)];
    document.getElementById('btnDeleteGoal').classList.remove('hidden');
  } else {
    document.getElementById('goalModalTitle').textContent = 'Tạo mục tiêu năm mới';
    document.getElementById('goalCode').value = generatePreviewCode('MT');
    document.getElementById('goalTitle').value = '';
    document.getElementById('goalDesc').value = '';

    populateGoalYearDropdown(Number(defaultYear));
    document.getElementById('goalMonthSelect').value = String(defaultMonth);
    document.getElementById('goalYearSelect').value = String(defaultYear);
    document.getElementById('goalTasksYearLabel').textContent = `Năm ${defaultYear}`;

    const matchedGroup = state.groups.find((g) => g.maNhomCongViec === defaultGroupId);
    document.getElementById('selectedGoalGroupId').value = matchedGroup ? matchedGroup.maNhomCongViec : '';
    document.getElementById('goalGroupSearchInput').value = matchedGroup ? matchedGroup.tenNhomCongViec : '';

    state.goalModalBaseStatus = 'Chưa thực hiện';
    state.goalModalSelectedStatus = 'Chưa thực hiện';
    state.goalLinkedTaskIds = [];
    document.getElementById('btnDeleteGoal').classList.add('hidden');
  }

  renderGoalStatusButtons();
  renderGoalLinkedTasksAndProgress();
  document.getElementById('goalModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('goalTitle').focus(), 40);
}

function closeGoalModal() {
  document.getElementById('goalModal').classList.add('hidden');
  document.getElementById('goalGroupSuggestions').classList.add('hidden');
  document.getElementById('goalTaskSuggestions').classList.add('hidden');
}

function renderGoalStatusButtons() {
  const allStatuses = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[state.goalModalBaseStatus] || allStatuses;
  const container = document.getElementById('goalStatusButtonsGroup');

  container.innerHTML = allStatuses
    .map((st) => {
      const isAllowed = allowed.includes(st);
      const isSelected = state.goalModalSelectedStatus === st;
      let activeCls = '';
      if (isSelected) {
        if (st === 'Chưa thực hiện') activeCls = 'active-todo';
        else if (st === 'Đang thực hiện') activeCls = 'active-doing';
        else activeCls = 'active-done';
      }
      return `
        <button
          type="button"
          class="status-option-btn ${activeCls}"
          data-goal-status-val="${st}"
          ${!isAllowed ? 'disabled' : ''}
        >
          ${st}
        </button>
      `;
    })
    .join('');

  container.querySelectorAll('[data-goal-status-val]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextStatus = btn.dataset.goalStatusVal;
      state.goalModalSelectedStatus = nextStatus;
      if (!state.editingGoal) {
        state.goalModalBaseStatus = nextStatus === 'Đã hoàn thành' ? 'Đang thực hiện' : 'Chưa thực hiện';
      }
      renderGoalStatusButtons();
    });
  });

  const hintEl = document.getElementById('goalStatusRuleHint');
  if (state.goalModalBaseStatus === 'Chưa thực hiện') {
    hintEl.textContent = 'Có thể chuyển sang "Đang thực hiện".';
  } else if (state.goalModalBaseStatus === 'Đang thực hiện') {
    hintEl.textContent = 'Có thể chuyển sang "Đã hoàn thành" hoặc "Chưa thực hiện".';
  } else {
    hintEl.textContent = 'Chỉ có thể chuyển về "Đang thực hiện".';
  }
}

function renderGoalLinkedTasksAndProgress() {
  const st = computeTaskProgressStats(state.goalLinkedTaskIds);
  document.getElementById('goalProgressSummaryText').textContent =
    `${st.total} công việc (Hoàn thành ${st.done}/${st.total})`;

  const barEl = document.getElementById('goalStackedBar');
  if (st.total === 0) {
    barEl.innerHTML = '';
  } else {
    barEl.innerHTML = `
      <div class="stacked-seg-todo" style="width:${st.todoPct.toFixed(1)}%" title="Chưa thực hiện: ${st.todo}"></div>
      <div class="stacked-seg-doing" style="width:${st.doingPct.toFixed(1)}%" title="Đang thực hiện: ${st.doing}"></div>
      <div class="stacked-seg-done" style="width:${st.donePct.toFixed(1)}%" title="Đã hoàn thành: ${st.done}"></div>
    `;
  }

  document.getElementById('goalStackedLegend').innerHTML = `
    <span class="stacked-legend-chip"><i class="dot dot-todo"></i> Chưa thực hiện: ${st.todo} (${st.todoPct.toFixed(1)}%)</span>
    <span class="stacked-legend-chip"><i class="dot dot-doing"></i> Đang thực hiện: ${st.doing} (${st.doingPct.toFixed(1)}%)</span>
    <span class="stacked-legend-chip"><i class="dot dot-done"></i> Đã hoàn thành: ${st.done} (${st.donePct.toFixed(1)}%)</span>
  `;

  const listEl = document.getElementById('goalLinkedTasksList');
  const validTasks = state.goalLinkedTaskIds
    .map((id) => state.tasks.find((t) => t.maCongViec === id))
    .filter(Boolean);

  if (validTasks.length === 0) {
    listEl.innerHTML = `<div style="font-size:12.5px;color:#64748b;padding:6px 2px;">Chưa có công việc nào gắn với mục tiêu này.</div>`;
    return;
  }

  listEl.innerHTML = validTasks
    .map((t) => {
      const pillCls =
        t.trangThai === 'Đã hoàn thành'
          ? 'pill-done'
          : t.trangThai === 'Đang thực hiện'
          ? 'pill-doing'
          : 'pill-todo';

      return `
        <div class="linked-task-row">
          <div class="linked-task-info">
            <span class="linked-task-title">${escapeHtml(t.tenCongViec)}</span>
            <div class="linked-task-meta">
              <span>Ngày: <strong>${escapeHtml(t.ngayThucHien)}</strong></span>
              <span class="stat-pill ${pillCls}">${escapeHtml(t.trangThai)}</span>
            </div>
          </div>
          <button type="button" class="btn-unlink" data-unlink-task="${escapeHtml(t.maCongViec)}" title="Gỡ khỏi mục tiêu">&times;</button>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-unlink-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rmId = btn.dataset.unlinkTask;
      state.goalLinkedTaskIds = state.goalLinkedTaskIds.filter((id) => id !== rmId);
      renderGoalLinkedTasksAndProgress();
    });
  });
}

function setupGoalGroupAutocomplete() {
  const input = document.getElementById('goalGroupSearchInput');
  const hiddenId = document.getElementById('selectedGoalGroupId');
  const dropdown = document.getElementById('goalGroupSuggestions');

  function renderList(keyword) {
    const activeGroups = getActiveGroupsSorted();
    const q = keyword.trim().toLowerCase();
    const filtered = activeGroups.filter((g) => g.tenNhomCongViec.toLowerCase().includes(q));

    let html = `
      <div class="suggestion-item ${hiddenId.value === '' ? 'selected' : ''}" data-goal-gid="" data-goal-gname="">
        <span style="font-style:italic;color:#64748b;">-- Không chọn nhóm (Chưa phân nhóm) --</span>
      </div>
    `;

    html += filtered
      .map(
        (g) => `
        <div class="suggestion-item ${g.maNhomCongViec === hiddenId.value ? 'selected' : ''}" data-goal-gid="${escapeHtml(g.maNhomCongViec)}" data-goal-gname="${escapeHtml(g.tenNhomCongViec)}">
          <span>${escapeHtml(g.tenNhomCongViec)}</span>
          ${getGroupTypeBadgeHtml(g.loaiCongViec)}
        </div>
      `
      )
      .join('');

    dropdown.innerHTML = html;
    dropdown.querySelectorAll('[data-goal-gid]').forEach((item) => {
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        hiddenId.value = item.dataset.goalGid;
        input.value = item.dataset.goalGname;
        dropdown.classList.add('hidden');
      });
    });
    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderList(''));
  input.addEventListener('input', () => {
    hiddenId.value = '';
    renderList(input.value);
  });

  document.addEventListener('click', (e) => {
    if (!document.getElementById('goalGroupSelectContainer').contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

function setupGoalTaskAutocomplete() {
  const input = document.getElementById('goalTaskSearchInput');
  const dropdown = document.getElementById('goalTaskSuggestions');

  function renderTaskSuggestions(keyword) {
    const selectedYear = parseInt(document.getElementById('goalYearSelect').value, 10);
    const q = keyword.trim().toLowerCase();

    const candidates = state.tasks.filter((t) => {
      if (state.goalLinkedTaskIds.includes(t.maCongViec)) return false;
      const parsed = parseTaskDMY(t.ngayThucHien);
      if (!parsed || parsed.y !== selectedYear) return false;
      if (!q) return true;
      return (
        t.tenCongViec.toLowerCase().includes(q) ||
        t.ngayThucHien.toLowerCase().includes(q) ||
        t.trangThai.toLowerCase().includes(q)
      );
    });

    if (candidates.length === 0) {
      dropdown.innerHTML = `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không có công việc phù hợp trong năm ${selectedYear}</div>`;
    } else {
      dropdown.innerHTML = candidates
        .slice(0, 25)
        .map(
          (t) => `
          <div class="suggestion-item" data-pick-task="${escapeHtml(t.maCongViec)}">
            <span>${escapeHtml(t.tenCongViec)}</span>
            <span class="sug-sub-meta">${escapeHtml(t.ngayThucHien)} • ${escapeHtml(t.trangThai)}</span>
          </div>
        `
        )
        .join('');

      dropdown.querySelectorAll('[data-pick-task]').forEach((item) => {
        item.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const tId = item.dataset.pickTask;
          if (!state.goalLinkedTaskIds.includes(tId)) {
            state.goalLinkedTaskIds.push(tId);
            renderGoalLinkedTasksAndProgress();
          }
          input.value = '';
          dropdown.classList.add('hidden');
        });
      });
    }

    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderTaskSuggestions(input.value));
  input.addEventListener('input', () => renderTaskSuggestions(input.value));

  document.addEventListener('click', (e) => {
    if (!document.getElementById('goalTaskSearchContainer').contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

function toggleInlineNewTaskBox() {
  const box = document.getElementById('inlineNewTaskBox');
  const activeGroups = getActiveGroupsSorted();
  if (activeGroups.length === 0) {
    const errEl = document.getElementById('goalModalError');
    errEl.textContent = 'Cần có ít nhất 1 Nhóm công việc đang sử dụng để tạo công việc mới.';
    errEl.classList.remove('hidden');
    return;
  }

  const isHidden = box.classList.contains('hidden');
  if (isHidden) {
    const goalYear = parseInt(document.getElementById('goalYearSelect').value, 10);
    const goalMonth = parseInt(document.getElementById('goalMonthSelect').value, 10);
    const now = getVietnamNow();
    const defaultDay = goalYear === now.getFullYear() && goalMonth === now.getMonth() + 1 ? now.getDate() : 1;

    document.getElementById('inlineTaskTitle').value = '';
    document.getElementById('inlineTaskDate').value = `${goalYear}-${pad2(goalMonth)}-${pad2(defaultDay)}`;

    const currentGoalGroup = document.getElementById('selectedGoalGroupId').value;
    const grpSelect = document.getElementById('inlineTaskGroupSelect');
    grpSelect.innerHTML = activeGroups
      .map(
        (g) =>
          `<option value="${escapeHtml(g.maNhomCongViec)}" ${g.maNhomCongViec === currentGoalGroup ? 'selected' : ''}>${escapeHtml(g.tenNhomCongViec)}</option>`
      )
      .join('');

    box.classList.remove('hidden');
    document.getElementById('inlineTaskTitle').focus();
  } else {
    box.classList.add('hidden');
  }
}

async function handleCreateInlineTaskForGoal() {
  const errEl = document.getElementById('goalModalError');
  errEl.classList.add('hidden');

  const tenCongViec = document.getElementById('inlineTaskTitle').value.trim();
  const isoDate = document.getElementById('inlineTaskDate').value;
  const nhomCongViec = document.getElementById('inlineTaskGroupSelect').value;
  const trangThai = document.getElementById('inlineTaskStatusSelect').value;

  if (!tenCongViec) {
    errEl.textContent = 'Vui lòng nhập tên công việc mới.';
    errEl.classList.remove('hidden');
    return;
  }
  if (!isoDate) {
    errEl.textContent = 'Vui lòng chọn ngày thực hiện cho công việc mới.';
    errEl.classList.remove('hidden');
    return;
  }

  const maCongViec = generatePreviewCode('CV');
  const ngayThucHien = isoToDmy(isoDate);
  const newTaskObj = {
    maCongViec,
    tenCongViec,
    moTa: '',
    nhomCongViec,
    ngayThucHien,
    trangThai
  };

  // Thêm ngay vào state & gắn vào danh sách công việc của mục tiêu đang mở
  state.tasks.push(newTaskObj);
  state.goalLinkedTaskIds.push(maCongViec);
  document.getElementById('inlineNewTaskBox').classList.add('hidden');
  renderGoalLinkedTasksAndProgress();

  // Lưu công việc lên Google Sheet ở hậu cảnh
  setSyncStatus(1);
  const res = await callApi(
    'saveTask',
    {
      isEdit: false,
      maCongViec,
      tenCongViec,
      moTa: '',
      nhomCongViec,
      ngayThucHien,
      trangThai
    },
    false
  );
  setSyncStatus(-1);

  if (res && res.success && res.task) {
    const idx = state.tasks.findIndex((t) => t.maCongViec === maCongViec);
    if (idx !== -1) state.tasks[idx] = res.task;
    if (res.task.maCongViec !== maCongViec) {
      state.goalLinkedTaskIds = state.goalLinkedTaskIds.map((id) =>
        id === maCongViec ? res.task.maCongViec : id
      );
      renderGoalLinkedTasksAndProgress();
    }
  }
}

async function handleSaveGoalSubmit(e) {
  e.preventDefault();
  const errEl = document.getElementById('goalModalError');
  errEl.classList.add('hidden');

  const isEdit = Boolean(state.editingGoal);
  const maMucTieu = isEdit ? state.editingGoal.maMucTieu : generatePreviewCode('MT');
  const tenMucTieu = document.getElementById('goalTitle').value.trim();
  const moTa = document.getElementById('goalDesc').value;
  const thangThucHien = parseInt(document.getElementById('goalMonthSelect').value, 10);
  const namThucHien = parseInt(document.getElementById('goalYearSelect').value, 10);
  const trangThai = state.goalModalSelectedStatus;

  let nhomCongViec = document.getElementById('selectedGoalGroupId').value.trim();
  const groupText = document.getElementById('goalGroupSearchInput').value.trim();
  if (!nhomCongViec && groupText) {
    const matched = getActiveGroupsSorted().find(
      (g) => g.tenNhomCongViec.toLowerCase() === groupText.toLowerCase()
    );
    if (matched) nhomCongViec = matched.maNhomCongViec;
  }

  if (!tenMucTieu) {
    errEl.textContent = 'Tên mục tiêu là bắt buộc.';
    errEl.classList.remove('hidden');
    return;
  }

  const snapshotGoals = state.goals.map((g) => ({ ...g }));
  const snapshotLinks = state.goalTasks.map((lk) => ({ ...lk }));
  const taskIdsToSave = [...state.goalLinkedTaskIds];

  const optimisticGoal = {
    maMucTieu,
    tenMucTieu,
    moTa,
    nhomCongViec,
    thangThucHien,
    namThucHien,
    trangThai
  };

  if (isEdit) {
    const idx = state.goals.findIndex((g) => g.maMucTieu === maMucTieu);
    if (idx !== -1) state.goals[idx] = optimisticGoal;
  } else {
    state.goals.push(optimisticGoal);
  }

  // Cập nhật liên kết MucTieuCongViec ngay trên bộ nhớ
  state.goalTasks = state.goalTasks.filter((lk) => lk.maMucTieu !== maMucTieu);
  taskIdsToSave.forEach((tId) => {
    state.goalTasks.push({ maMucTieu, maCongViec: tId });
  });

  closeGoalModal();
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi(
    'saveGoal',
    {
      isEdit,
      maMucTieu,
      tenMucTieu,
      moTa,
      nhomCongViec,
      thangThucHien,
      namThucHien,
      trangThai,
      taskIds: taskIdsToSave
    },
    false
  );
  setSyncStatus(-1);

  if (!res || !res.success) {
    state.goals = snapshotGoals;
    state.goalTasks = snapshotLinks;
    renderCurrentPage();
    openGoalModal(isEdit ? snapshotGoals.find((g) => g.maMucTieu === maMucTieu) : null, nhomCongViec, thangThucHien, namThucHien);
    const errAfter = document.getElementById('goalModalError');
    errAfter.textContent = (res && res.message) || 'Lưu mục tiêu thất bại, vui lòng thử lại.';
    errAfter.classList.remove('hidden');
    return;
  }

  if (res.goal) {
    const idx = state.goals.findIndex((g) => g.maMucTieu === maMucTieu);
    if (idx !== -1) state.goals[idx] = res.goal;
  }
  if (Array.isArray(res.goalTasks)) {
    state.goalTasks = res.goalTasks;
  }
  renderCurrentPage();
}

async function handleDeleteGoalClick() {
  if (!state.editingGoal) return;
  const targetGoal = state.editingGoal;

  const confirmed = await openConfirmPopup({
    title: 'Xoá mục tiêu năm',
    message: `Bạn có chắc chắn muốn xoá mục tiêu "${targetGoal.tenMucTieu}"? Các liên kết với công việc thuộc mục tiêu này cũng sẽ được gỡ bỏ.`,
    confirmLabel: 'Xoá mục tiêu'
  });
  if (!confirmed) return;

  const snapshotGoals = state.goals.map((g) => ({ ...g }));
  const snapshotLinks = state.goalTasks.map((lk) => ({ ...lk }));

  state.goals = state.goals.filter((g) => g.maMucTieu !== targetGoal.maMucTieu);
  state.goalTasks = state.goalTasks.filter((lk) => lk.maMucTieu !== targetGoal.maMucTieu);

  closeGoalModal();
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('deleteGoal', { maMucTieu: targetGoal.maMucTieu }, false);
  setSyncStatus(-1);

  if (!res || !res.success) {
    state.goals = snapshotGoals;
    state.goalTasks = snapshotLinks;
    renderCurrentPage();
  }
}

/* ==========================================================================
   RENDER LỊCH TUẦN & LỊCH THÁNG
   ========================================================================== */

function renderCalendarPage() {
  const isWeek = state.calendarMode === 'week';
  document.getElementById('weekCalendarWrapper').classList.toggle('hidden', !isWeek);
  document.getElementById('monthCalendarWrapper').classList.toggle('hidden', isWeek);

  if (isWeek) renderWeekView();
  else renderMonthView();
}

function renderDailyStatsBoxes(datesList, isMonthMode) {
  const container = document.getElementById('dailyStatsContainer');
  container.classList.toggle('month-mode', Boolean(isMonthMode));
  const todayStr = formatDateDMY(getVietnamNow());

  container.innerHTML = datesList
    .map((d) => {
      const dStr = formatDateDMY(d);
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isToday = dStr === todayStr;

      const dayTasks = state.tasks.filter((t) => t.ngayThucHien === dStr);
      const todoCount = dayTasks.filter((t) => t.trangThai === 'Chưa thực hiện').length;
      const doingCount = dayTasks.filter((t) => t.trangThai === 'Đang thực hiện').length;
      const doneCount = dayTasks.filter((t) => t.trangThai === 'Đã hoàn thành').length;

      return `
        <div class="day-stat-card ${isWeekend ? 'is-weekend' : ''} ${isToday ? 'is-today' : ''}">
          <div class="day-stat-header">
            <span>${WEEKDAY_NAMES[dayOfWeek]}</span>
            <span>${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}</span>
          </div>
          <div class="day-stat-counts">
            <div class="stat-row">
              <span>Chưa thực hiện</span>
              <span class="stat-pill pill-todo">${todoCount}</span>
            </div>
            <div class="stat-row">
              <span>Đang thực hiện</span>
              <span class="stat-pill pill-doing">${doingCount}</span>
            </div>
            <div class="stat-row">
              <span>Đã hoàn thành</span>
              <span class="stat-pill pill-done">${doneCount}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderWeekView() {
  const monday = getMondayOfWeek(state.anchorDate);
  const todayStr = formatDateDMY(getVietnamNow());
  const weekDates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    weekDates.push(d);
  }

  document.getElementById('periodLabel').textContent =
    `Tuần: ${formatDateDMY(weekDates[0])} — ${formatDateDMY(weekDates[6])}`;

  renderDailyStatsBoxes(weekDates, false);

  const thead = document.getElementById('weekTableHead');
  const tbody = document.getElementById('weekTableBody');

  thead.innerHTML = `
    <tr>
      <th class="group-col-header">Nhóm công việc</th>
      ${weekDates
        .map((d) => {
          const dStr = formatDateDMY(d);
          const dow = d.getDay();
          const isWeekend = dow === 0 || dow === 6;
          const isToday = dStr === todayStr;
          const thClasses = [isWeekend ? 'weekend-col' : '', isToday ? 'today-col' : '']
            .filter(Boolean)
            .join(' ');

          return `
            <th class="${thClasses}">
              <div class="th-weekday">${WEEKDAY_NAMES[dow]}</div>
              <div class="th-date">${dStr}</div>
              ${isToday ? '<span class="today-pill-tag">Hôm nay</span>' : ''}
            </th>
          `;
        })
        .join('')}
    </tr>
  `;

  const activeGroups = getActiveGroupsSorted();
  if (activeGroups.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="padding: 32px; text-align: center; color: #64748b;">
          Chưa có Nhóm công việc nào đang bật (TrangThaiSuDung = TRUE). Hãy vào mục <strong>Cài đặt nhóm</strong> ở menu trái để tạo nhóm.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = activeGroups
    .map((group) => {
      const cellsHtml = weekDates
        .map((d) => {
          const dStr = formatDateDMY(d);
          const dow = d.getDay();
          const isWeekend = dow === 0 || dow === 6;
          const isToday = dStr === todayStr;

          const cellClasses = [
            'calendar-cell',
            isWeekend ? 'weekend-cell' : '',
            isToday ? 'today-col' : ''
          ]
            .filter(Boolean)
            .join(' ');

          const cellTasks = state.tasks.filter(
            (t) => t.nhomCongViec === group.maNhomCongViec && t.ngayThucHien === dStr
          );

          const tasksHtml = cellTasks
            .map(
              (t) => `
              <div class="task-card ${getStatusClass(t.trangThai)}" data-task-id="${escapeHtml(t.maCongViec)}">
                ${escapeHtml(t.tenCongViec)}
              </div>
            `
            )
            .join('');

          return `
            <td class="${cellClasses}" data-group-id="${escapeHtml(group.maNhomCongViec)}" data-date="${dStr}">
              <div class="task-list">${tasksHtml}</div>
              <button type="button" class="cell-add-btn" data-add-group="${escapeHtml(group.maNhomCongViec)}" data-add-date="${dStr}">
                + Tạo công việc
              </button>
            </td>
          `;
        })
        .join('');

      return `
        <tr>
          <td class="group-name-cell">
            <div>${escapeHtml(group.tenNhomCongViec)}</div>
            ${getGroupTypeBadgeHtml(group.loaiCongViec)}
          </td>
          ${cellsHtml}
        </tr>
      `;
    })
    .join('');

  bindCalendarTaskEvents(tbody);
}

function renderMonthView() {
  const year = state.anchorDate.getFullYear();
  const month = state.anchorDate.getMonth();
  const todayStr = formatDateDMY(getVietnamNow());

  document.getElementById('periodLabel').textContent = `Tháng ${pad2(month + 1)}/${year}`;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthDates = [];
  for (let day = 1; day <= daysInMonth; day++) {
    monthDates.push(new Date(year, month, day));
  }
  renderDailyStatsBoxes(monthDates, true);

  const firstDay = new Date(year, month, 1);
  const startMonday = getMondayOfWeek(firstDay);

  const lastDay = new Date(year, month, daysInMonth);
  const endDayOfWeek = lastDay.getDay();
  const addDays = endDayOfWeek === 0 ? 0 : 7 - endDayOfWeek;
  const endSunday = new Date(year, month, daysInMonth + addDays);

  const groupMap = {};
  state.groups.forEach((g) => {
    groupMap[g.maNhomCongViec] = g.tenNhomCongViec;
  });
  const activeGroups = getActiveGroupsSorted();
  const defaultGroupId = activeGroups.length > 0 ? activeGroups[0].maNhomCongViec : '';

  const cells = [];
  const cursor = new Date(startMonday);
  while (cursor <= endSunday) {
    const dStr = formatDateDMY(cursor);
    const isCurrentMonth = cursor.getMonth() === month;
    const dow = cursor.getDay();
    const isWeekend = dow === 0 || dow === 6;
    const isToday = dStr === todayStr;

    const dayTasks = state.tasks.filter((t) => t.ngayThucHien === dStr);
    const tasksHtml = dayTasks
      .map(
        (t) => `
        <div class="task-card ${getStatusClass(t.trangThai)}" data-task-id="${escapeHtml(t.maCongViec)}">
          <span class="task-group-tag">${escapeHtml(groupMap[t.nhomCongViec] || t.nhomCongViec)}</span>
          ${escapeHtml(t.tenCongViec)}
        </div>
      `
      )
      .join('');

    const monthCellCls = [
      'month-cell',
      'calendar-cell',
      !isCurrentMonth ? 'other-month' : '',
      isWeekend ? 'is-weekend' : '',
      isToday ? 'today-col' : ''
    ]
      .filter(Boolean)
      .join(' ');

    cells.push(`
      <div class="${monthCellCls}">
        <div class="month-cell-header">
          <span>${pad2(cursor.getDate())}/${pad2(cursor.getMonth() + 1)}</span>
          ${isToday ? '<span class="today-pill-tag">Hôm nay</span>' : ''}
        </div>
        <div class="task-list">${tasksHtml}</div>
        ${
          defaultGroupId
            ? `<button type="button" class="cell-add-btn" data-add-group="${escapeHtml(defaultGroupId)}" data-add-date="${dStr}">+ Tạo công việc</button>`
            : ''
        }
      </div>
    `);

    cursor.setDate(cursor.getDate() + 1);
  }

  const gridBody = document.getElementById('monthGridBody');
  gridBody.innerHTML = cells.join('');
  bindCalendarTaskEvents(gridBody);
}

function bindCalendarTaskEvents(container) {
  container.querySelectorAll('[data-task-id]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      const taskId = card.dataset.taskId;
      const task = state.tasks.find((t) => t.maCongViec === taskId);
      if (task) openTaskModal(task);
    });
  });

  container.querySelectorAll('[data-add-date]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTaskModal(null, btn.dataset.addGroup, btn.dataset.addDate);
    });
  });
}

/* ==========================================================================
   POPUP CÔNG VIỆC (CÓ CHỌN MỤC TIÊU NĂM + OPTIMISTIC SAVE)
   ========================================================================== */

function openTaskModal(task = null, defaultGroupId = '', defaultDateDMY = '') {
  const activeGroups = getActiveGroupsSorted();
  if (activeGroups.length === 0) {
    switchPage('groups');
    openGroupModal(null);
    return;
  }

  state.editingTask = task;
  document.getElementById('taskModalError').classList.add('hidden');
  document.getElementById('taskGoalSearchInput').value = '';

  if (task) {
    document.getElementById('taskModalTitle').textContent = 'Chỉnh sửa công việc';
    document.getElementById('taskCode').value = task.maCongViec;
    document.getElementById('taskTitle').value = task.tenCongViec;
    document.getElementById('taskDesc').value = task.moTa || '';
    const iso = dmyToIso(task.ngayThucHien);
    document.getElementById('taskDate').value = iso;
    document.getElementById('taskGoalYearHint').textContent = getYearFromIsoDate(iso);

    const matchedGroup =
      state.groups.find((g) => g.maNhomCongViec === task.nhomCongViec) || activeGroups[0];
    document.getElementById('selectedGroupId').value = matchedGroup.maNhomCongViec;
    document.getElementById('groupSearchInput').value = matchedGroup.tenNhomCongViec;

    state.currentModalBaseStatus = task.trangThai;
    state.currentModalSelectedStatus = task.trangThai;
    state.taskSelectedGoalIds = [...getLinkedGoalIdsOfTask(task.maCongViec)];
    document.getElementById('btnDeleteTask').classList.remove('hidden');
  } else {
    document.getElementById('taskModalTitle').textContent = 'Tạo công việc mới';
    document.getElementById('taskCode').value = generatePreviewCode('CV');
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDesc').value = '';
    const iso = dmyToIso(defaultDateDMY || formatDateDMY(getVietnamNow()));
    document.getElementById('taskDate').value = iso;
    document.getElementById('taskGoalYearHint').textContent = getYearFromIsoDate(iso);

    const defGroup =
      activeGroups.find((g) => g.maNhomCongViec === defaultGroupId) || activeGroups[0];
    document.getElementById('selectedGroupId').value = defGroup.maNhomCongViec;
    document.getElementById('groupSearchInput').value = defGroup.tenNhomCongViec;

    state.currentModalBaseStatus = 'Chưa thực hiện';
    state.currentModalSelectedStatus = 'Chưa thực hiện';
    state.taskSelectedGoalIds = [];
    document.getElementById('btnDeleteTask').classList.add('hidden');
  }

  renderStatusButtons();
  renderTaskSelectedGoalChips();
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
  const goalsSelected = state.taskSelectedGoalIds
    .map((id) => state.goals.find((g) => g.maMucTieu === id))
    .filter(Boolean);

  if (goalsSelected.length === 0) {
    wrap.innerHTML = '';
    return;
  }

  wrap.innerHTML = goalsSelected
    .map(
      (g) => `
      <span class="linked-goal-chip">
        <span>T${g.thangThucHien}: ${escapeHtml(g.tenMucTieu)}</span>
        <button type="button" data-remove-task-goal="${escapeHtml(g.maMucTieu)}" title="Bỏ chọn">&times;</button>
      </span>
    `
    )
    .join('');

  wrap.querySelectorAll('[data-remove-task-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rmId = btn.dataset.removeTaskGoal;
      state.taskSelectedGoalIds = state.taskSelectedGoalIds.filter((id) => id !== rmId);
      renderTaskSelectedGoalChips();
    });
  });
}

function setupTaskGoalAutocomplete() {
  const input = document.getElementById('taskGoalSearchInput');
  const dropdown = document.getElementById('taskGoalSuggestions');

  function renderGoalList(keyword) {
    const taskYear = getYearFromIsoDate(document.getElementById('taskDate').value);
    const q = keyword.trim().toLowerCase();

    const availableGoals = state.goals.filter((g) => {
      if (Number(g.namThucHien) !== taskYear) return false;
      if (state.taskSelectedGoalIds.includes(g.maMucTieu)) return false;
      if (!q) return true;
      return (
        g.tenMucTieu.toLowerCase().includes(q) ||
        `tháng ${g.thangThucHien}`.includes(q) ||
        g.trangThai.toLowerCase().includes(q)
      );
    });

    if (availableGoals.length === 0) {
      dropdown.innerHTML = `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không có mục tiêu năm ${taskYear} phù hợp</div>`;
    } else {
      dropdown.innerHTML = availableGoals
        .map(
          (g) => `
          <div class="suggestion-item" data-pick-goal="${escapeHtml(g.maMucTieu)}">
            <span>${escapeHtml(g.tenMucTieu)}</span>
            <span class="sug-sub-meta">Tháng ${g.thangThucHien}/${g.namThucHien} • ${escapeHtml(g.trangThai)}</span>
          </div>
        `
        )
        .join('');

      dropdown.querySelectorAll('[data-pick-goal]').forEach((item) => {
        item.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const gId = item.dataset.pickGoal;
          if (!state.taskSelectedGoalIds.includes(gId)) {
            state.taskSelectedGoalIds.push(gId);
            renderTaskSelectedGoalChips();
          }
          input.value = '';
          dropdown.classList.add('hidden');
        });
      });
    }

    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderGoalList(input.value));
  input.addEventListener('input', () => renderGoalList(input.value));

  document.addEventListener('click', (e) => {
    if (!document.getElementById('taskGoalSelectContainer').contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

function renderStatusButtons() {
  const allStatuses = ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'];
  const allowed = STATUS_TRANSITIONS[state.currentModalBaseStatus] || allStatuses;
  const container = document.getElementById('statusButtonsGroup');

  container.innerHTML = allStatuses
    .map((st) => {
      const isAllowed = allowed.includes(st);
      const isSelected = state.currentModalSelectedStatus === st;
      let activeCls = '';
      if (isSelected) {
        if (st === 'Chưa thực hiện') activeCls = 'active-todo';
        else if (st === 'Đang thực hiện') activeCls = 'active-doing';
        else activeCls = 'active-done';
      }
      return `
        <button
          type="button"
          class="status-option-btn ${activeCls}"
          data-status-val="${st}"
          ${!isAllowed ? 'disabled' : ''}
        >
          ${st}
        </button>
      `;
    })
    .join('');

  container.querySelectorAll('.status-option-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextStatus = btn.dataset.statusVal;
      state.currentModalSelectedStatus = nextStatus;
      if (!state.editingTask) {
        state.currentModalBaseStatus = nextStatus === 'Đã hoàn thành' ? 'Đang thực hiện' : 'Chưa thực hiện';
      }
      renderStatusButtons();
    });
  });

  const hintEl = document.getElementById('statusRuleHint');
  if (state.currentModalBaseStatus === 'Chưa thực hiện') {
    hintEl.textContent = 'Có thể chuyển sang "Đang thực hiện".';
  } else if (state.currentModalBaseStatus === 'Đang thực hiện') {
    hintEl.textContent = 'Có thể chuyển sang "Đã hoàn thành" hoặc "Chưa thực hiện".';
  } else {
    hintEl.textContent = 'Chỉ có thể chuyển về "Đang thực hiện".';
  }
}

function setupGroupAutocomplete() {
  const input = document.getElementById('groupSearchInput');
  const hiddenId = document.getElementById('selectedGroupId');
  const dropdown = document.getElementById('groupSuggestions');

  function renderSuggestions(keyword) {
    const activeGroups = getActiveGroupsSorted();
    const q = keyword.trim().toLowerCase();
    const filtered = activeGroups.filter((g) =>
      g.tenNhomCongViec.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      dropdown.innerHTML = `<div class="suggestion-item" style="color:#94a3b8;cursor:default;">Không tìm thấy nhóm phù hợp</div>`;
    } else {
      dropdown.innerHTML = filtered
        .map(
          (g) => `
          <div class="suggestion-item ${g.maNhomCongViec === hiddenId.value ? 'selected' : ''}" data-gid="${escapeHtml(g.maNhomCongViec)}" data-gname="${escapeHtml(g.tenNhomCongViec)}">
            <span>${escapeHtml(g.tenNhomCongViec)}</span>
            ${getGroupTypeBadgeHtml(g.loaiCongViec)}
          </div>
        `
        )
        .join('');

      dropdown.querySelectorAll('[data-gid]').forEach((item) => {
        item.addEventListener('mousedown', (e) => {
          e.preventDefault();
          hiddenId.value = item.dataset.gid;
          input.value = item.dataset.gname;
          dropdown.classList.add('hidden');
        });
      });
    }
    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderSuggestions(''));
  input.addEventListener('input', () => {
    hiddenId.value = '';
    renderSuggestions(input.value);
  });

  document.addEventListener('click', (e) => {
    if (!document.getElementById('groupSelectContainer').contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

async function handleSaveTaskSubmit(e) {
  e.preventDefault();
  const errEl = document.getElementById('taskModalError');
  errEl.classList.add('hidden');

  const isEdit = Boolean(state.editingTask);
  const maCongViec = isEdit ? state.editingTask.maCongViec : generatePreviewCode('CV');
  const tenCongViec = document.getElementById('taskTitle').value.trim();
  const moTa = document.getElementById('taskDesc').value;
  let nhomCongViec = document.getElementById('selectedGroupId').value.trim();
  const searchName = document.getElementById('groupSearchInput').value.trim();
  const ngayThucHien = isoToDmy(document.getElementById('taskDate').value);
  const trangThai = state.currentModalSelectedStatus;
  const goalIdsToSave = [...state.taskSelectedGoalIds];

  if (!nhomCongViec && searchName) {
    const exact = getActiveGroupsSorted().find(
      (g) => g.tenNhomCongViec.toLowerCase() === searchName.toLowerCase()
    );
    if (exact) nhomCongViec = exact.maNhomCongViec;
  }

  if (!nhomCongViec) {
    errEl.textContent = 'Vui lòng chọn một Nhóm công việc hợp lệ từ danh sách gợi ý.';
    errEl.classList.remove('hidden');
    return;
  }

  const snapshotTasks = state.tasks.map((t) => ({ ...t }));
  const snapshotLinks = state.goalTasks.map((lk) => ({ ...lk }));
  const optimisticTask = {
    maCongViec,
    tenCongViec,
    moTa,
    nhomCongViec,
    ngayThucHien,
    trangThai
  };

  if (isEdit) {
    const idx = state.tasks.findIndex((t) => t.maCongViec === maCongViec);
    if (idx !== -1) state.tasks[idx] = optimisticTask;
  } else {
    state.tasks.push(optimisticTask);
  }

  // Đồng bộ ngay bảng liên kết Mục tiêu - Công việc trên state
  state.goalTasks = state.goalTasks.filter((lk) => lk.maCongViec !== maCongViec);
  goalIdsToSave.forEach((gId) => {
    state.goalTasks.push({ maMucTieu: gId, maCongViec });
  });

  closeTaskModal();
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi(
    'saveTask',
    {
      isEdit,
      maCongViec,
      tenCongViec,
      moTa,
      nhomCongViec,
      ngayThucHien,
      trangThai,
      goalIds: goalIdsToSave
    },
    false
  );
  setSyncStatus(-1);

  if (!res || !res.success) {
    state.tasks = snapshotTasks;
    state.goalTasks = snapshotLinks;
    renderCurrentPage();
    openTaskModal(isEdit ? snapshotTasks.find((t) => t.maCongViec === maCongViec) : null, nhomCongViec, ngayThucHien);
    const errElAfter = document.getElementById('taskModalError');
    errElAfter.textContent = (res && res.message) || 'Lưu đồng bộ thất bại, vui lòng thử lại.';
    errElAfter.classList.remove('hidden');
    return;
  }

  const targetIdx = state.tasks.findIndex((t) => t.maCongViec === maCongViec);
  if (targetIdx !== -1 && res.task) {
    state.tasks[targetIdx] = res.task;
  }
  if (Array.isArray(res.goalTasks)) {
    state.goalTasks = res.goalTasks;
  }
  renderCurrentPage();
}

async function handleDeleteTaskClick() {
  if (!state.editingTask) return;
  const targetTask = state.editingTask;

  const confirmed = await openConfirmPopup({
    title: 'Xoá công việc',
    message: `Bạn có chắc chắn muốn xoá công việc "${targetTask.tenCongViec}"? Thao tác này không thể hoàn tác.`,
    confirmLabel: 'Xoá công việc'
  });
  if (!confirmed) return;

  const snapshotTasks = state.tasks.map((t) => ({ ...t }));
  const snapshotLinks = state.goalTasks.map((lk) => ({ ...lk }));

  state.tasks = state.tasks.filter((t) => t.maCongViec !== targetTask.maCongViec);
  state.goalTasks = state.goalTasks.filter((lk) => lk.maCongViec !== targetTask.maCongViec);

  closeTaskModal();
  renderCurrentPage();

  setSyncStatus(1);
  const res = await callApi('deleteTask', { maCongViec: targetTask.maCongViec }, false);
  setSyncStatus(-1);

  if (!res || !res.success) {
    state.tasks = snapshotTasks;
    state.goalTasks = snapshotLinks;
    renderCurrentPage();
  }
}

/* ==========================================================================
   TRANG THỐNG KÊ:
   1. HEATMAP NGÀY x THÁNG
   2. HEATMAP NHÓM x 12 THÁNG
   3. BẢNG THỐNG KÊ MỤC TIÊU NĂM (12 THÁNG + TỔNG + THANH TIẾN ĐỘ 3 MÀU)
   4. 2 BIỂU ĐỒ TRÒN: NHÓM CÔNG VIỆC & LOẠI CÔNG VIỆC
   ========================================================================== */

function getHeatmapCellStyle(val, maxVal) {
  if (val === 0 || maxVal === 0) {
    return 'background-color:#ffffff;color:#94a3b8;';
  }
  const ratio = val / maxVal;
  const lightness = Math.round(90 - ratio * 64);
  const textColor = lightness < 55 ? '#ffffff' : '#0f172a';
  return `background-color:hsl(214, 88%, ${lightness}%);color:${textColor};font-weight:700;`;
}

function renderStatsPage() {
  const year = state.heatmapYear;
  document.getElementById('heatmapYearLabel').textContent = year;

  const yearTextEl = document.getElementById('groupHeatmapYearText');
  if (yearTextEl) yearTextEl.textContent = `Năm ${year}`;

  const goalStatsYearEl = document.getElementById('goalStatsYearText');
  if (goalStatsYearEl) goalStatsYearEl.textContent = `Năm ${year}`;

  populateHeatmapGroupFilter();
  renderDayMonthHeatmap(year);
  renderGroupMonthHeatmap(year);
  renderGoalStatsTable(year);
  renderBothPieCharts();
}

function renderDayMonthHeatmap(year) {
  const nowVN = getVietnamNow();
  const curDay = nowVN.getDate();
  const curMonth = nowVN.getMonth() + 1;
  const curYear = nowVN.getFullYear();
  const filterGroupId = state.heatmapGroupFilter || 'ALL';

  const counts = Array.from({ length: 12 }, () => Array(32).fill(0));
  let maxCellCount = 0;

  state.tasks.forEach((t) => {
    if (filterGroupId !== 'ALL' && t.nhomCongViec !== filterGroupId) return;
    const parsed = parseTaskDMY(t.ngayThucHien);
    if (!parsed) return;
    const { d, m, y } = parsed;
    if (y === year && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      counts[m - 1][d] += 1;
      if (counts[m - 1][d] > maxCellCount) {
        maxCellCount = counts[m - 1][d];
      }
    }
  });

  let headerCols = '<th>Tháng \\ Ngày</th>';
  for (let d = 1; d <= 31; d++) {
    headerCols += `<th>${d}</th>`;
  }
  headerCols += '<th>Tổng</th>';

  let bodyRows = '';
  for (let m = 1; m <= 12; m++) {
    const validDays = new Date(year, m, 0).getDate();
    let monthTotal = 0;
    let rowCells = `<td class="heatmap-month-label">Tháng ${m}</td>`;

    for (let d = 1; d <= 31; d++) {
      if (d > validDays) {
        rowCells += `<td class="heatmap-invalid-day"></td>`;
      } else {
        const val = counts[m - 1][d];
        monthTotal += val;
        const isTodayCell = year === curYear && m === curMonth && d === curDay;

        if (isTodayCell) {
          rowCells += `<td class="heatmap-today-cell" title="Hôm nay (${pad2(d)}/${pad2(m)}/${year}): ${val} công việc">${val}</td>`;
        } else {
          const styleAttr = getHeatmapCellStyle(val, maxCellCount);
          rowCells += `<td style="${styleAttr}">${val}</td>`;
        }
      }
    }

    rowCells += `<td class="heatmap-total-col">${monthTotal}</td>`;
    bodyRows += `<tr>${rowCells}</tr>`;
  }

  document.getElementById('heatmapTable').innerHTML = `
    <thead><tr>${headerCols}</tr></thead>
    <tbody>${bodyRows}</tbody>
  `;
}

function renderGroupMonthHeatmap(year) {
  const tableEl = document.getElementById('groupMonthHeatmapTable');
  const groupsList = getAllGroupsSorted();

  if (groupsList.length === 0) {
    tableEl.innerHTML = `<tbody><tr><td style="padding:24px;color:#64748b;">Chưa có nhóm công việc để thống kê.</td></tr></tbody>`;
    return;
  }

  const groupIndexMap = {};
  groupsList.forEach((g, idx) => {
    groupIndexMap[g.maNhomCongViec] = idx;
  });

  const matrix = Array.from({ length: groupsList.length }, () => Array(13).fill(0));
  let maxCell = 0;
  let grandTotal = 0;

  state.tasks.forEach((t) => {
    const parsed = parseTaskDMY(t.ngayThucHien);
    if (!parsed || parsed.y !== year) return;
    const gIdx = groupIndexMap[t.nhomCongViec];
    if (gIdx === undefined || parsed.m < 1 || parsed.m > 12) return;

    matrix[gIdx][parsed.m] += 1;
    grandTotal += 1;
    if (matrix[gIdx][parsed.m] > maxCell) {
      maxCell = matrix[gIdx][parsed.m];
    }
  });

  let headerHtml = '<th>Nhóm công việc</th>';
  for (let m = 1; m <= 12; m++) {
    headerHtml += `<th>T${m}</th>`;
  }
  headerHtml += '<th>Tổng nhóm (%)</th>';

  let bodyHtml = '';
  groupsList.forEach((grp, idx) => {
    let groupTotal = 0;
    let monthCells = '';

    for (let m = 1; m <= 12; m++) {
      const val = matrix[idx][m];
      groupTotal += val;
      const styleAttr = getHeatmapCellStyle(val, maxCell);
      monthCells += `<td style="${styleAttr}">${val}</td>`;
    }

    const pct = grandTotal > 0 ? ((groupTotal / grandTotal) * 100).toFixed(1) : '0.0';
    bodyHtml += `
      <tr>
        <td class="heatmap-month-label">
          ${escapeHtml(grp.tenNhomCongViec)}
          ${getGroupTypeBadgeHtml(grp.loaiCongViec)}
        </td>
        ${monthCells}
        <td class="heatmap-total-col">
          ${groupTotal} <span class="group-pct-sub">(${pct}%)</span>
        </td>
      </tr>
    `;
  });

  tableEl.innerHTML = `
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  `;
}

/**
 * Bảng 3: Thống kê Mục tiêu năm
 * Các cột: Nhóm công việc | Mục tiêu năm | T1..T12 | Tổng CV | Thanh tiến độ tỷ lệ % (gom 1 thanh 3 màu + % + số lượng)
 */
function renderGoalStatsTable(year) {
  const tableEl = document.getElementById('goalStatsTable');
  const yearGoals = state.goals.filter((g) => Number(g.namThucHien) === year);

  if (yearGoals.length === 0) {
    tableEl.innerHTML = `<tbody><tr><td style="padding:24px;color:#64748b;">Chưa có Mục tiêu năm nào trong năm ${year}.</td></tr></tbody>`;
    return;
  }

  const groupsSorted = getAllGroupsSorted();
  const groupOrderMap = {};
  const groupInfoMap = {};
  groupsSorted.forEach((g, idx) => {
    groupOrderMap[g.maNhomCongViec] = idx;
    groupInfoMap[g.maNhomCongViec] = g;
  });

  // Sắp xếp mục tiêu theo thứ tự Nhóm công việc, sau đó theo Tháng thực hiện
  const sortedGoals = [...yearGoals].sort((a, b) => {
    const oa = a.nhomCongViec && groupOrderMap[a.nhomCongViec] !== undefined ? groupOrderMap[a.nhomCongViec] : 99999;
    const ob = b.nhomCongViec && groupOrderMap[b.nhomCongViec] !== undefined ? groupOrderMap[b.nhomCongViec] : 99999;
    if (oa !== ob) return oa - ob;
    if (a.thangThucHien !== b.thangThucHien) return a.thangThucHien - b.thangThucHien;
    return a.tenMucTieu.localeCompare(b.tenMucTieu, 'vi');
  });

  const taskMap = {};
  state.tasks.forEach((t) => {
    taskMap[t.maCongViec] = t;
  });

  // Tính ma trận số lượng công việc theo từng tháng cho mỗi mục tiêu để tô màu Heatmap đồng bộ
  let maxMonthCell = 0;
  const rowsComputed = sortedGoals.map((gl) => {
    const linkedIds = getLinkedTaskIdsOfGoal(gl.maMucTieu);
    const monthCounts = Array(13).fill(0);

    linkedIds.forEach((tId) => {
      const t = taskMap[tId];
      if (!t) return;
      const parsed = parseTaskDMY(t.ngayThucHien);
      if (parsed && parsed.y === year && parsed.m >= 1 && parsed.m <= 12) {
        monthCounts[parsed.m] += 1;
        if (monthCounts[parsed.m] > maxMonthCell) {
          maxMonthCell = monthCounts[parsed.m];
        }
      }
    });

    // Tiến độ tổng thể của mục tiêu (tất cả công việc liên kết với mục tiêu này)
    const progress = computeTaskProgressStats(linkedIds);
    return {
      goal: gl,
      monthCounts,
      progress
    };
  });

  let headerHtml = '<th>Nhóm công việc</th><th>Mục tiêu năm</th>';
  for (let m = 1; m <= 12; m++) {
    headerHtml += `<th>T${m}</th>`;
  }
  headerHtml += '<th>Tổng</th><th>Tiến độ thực hiện (% &amp; Số lượng)</th>';

  const bodyHtml = rowsComputed
    .map(({ goal, monthCounts, progress }) => {
      const grp = goal.nhomCongViec ? groupInfoMap[goal.nhomCongViec] : null;
      const groupLabelHtml = grp
        ? `${escapeHtml(grp.tenNhomCongViec)} ${getGroupTypeBadgeHtml(grp.loaiCongViec)}`
        : `<span style="color:#64748b;font-style:italic;">Chưa phân nhóm</span>`;

      let mCells = '';
      for (let m = 1; m <= 12; m++) {
        const val = monthCounts[m];
        const styleAttr = getHeatmapCellStyle(val, maxMonthCell);
        mCells += `<td style="${styleAttr}">${val}</td>`;
      }

      const barHtml =
        progress.total > 0
          ? `
            <div class="stacked-bar-track">
              <div class="stacked-seg-todo" style="width:${progress.todoPct.toFixed(1)}%" title="Chưa thực hiện: ${progress.todo}"></div>
              <div class="stacked-seg-doing" style="width:${progress.doingPct.toFixed(1)}%" title="Đang thực hiện: ${progress.doing}"></div>
              <div class="stacked-seg-done" style="width:${progress.donePct.toFixed(1)}%" title="Đã hoàn thành: ${progress.done}"></div>
            </div>
            <div class="stacked-bar-legend">
              <span class="stacked-legend-chip"><i class="dot dot-todo"></i> ${progress.todo} (${progress.todoPct.toFixed(0)}%)</span>
              <span class="stacked-legend-chip"><i class="dot dot-doing"></i> ${progress.doing} (${progress.doingPct.toFixed(0)}%)</span>
              <span class="stacked-legend-chip"><i class="dot dot-done"></i> ${progress.done} (${progress.donePct.toFixed(0)}%)</span>
            </div>
          `
          : `<span style="font-size:12px;color:#94a3b8;">Chưa gắn công việc (0)</span>`;

      return `
        <tr>
          <td class="heatmap-month-label">${groupLabelHtml}</td>
          <td class="goal-stats-name-cell">
            <div>${escapeHtml(goal.tenMucTieu)}</div>
            <span style="font-size:11px;color:#64748b;font-weight:500;">Tháng mục tiêu: T${goal.thangThucHien}/${goal.namThucHien}</span>
          </td>
          ${mCells}
          <td class="heatmap-total-col">${progress.total}</td>
          <td class="goal-stats-progress-cell">${barHtml}</td>
        </tr>
      `;
    })
    .join('');

  tableEl.innerHTML = `
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  `;
}

function renderBothPieCharts() {
  const year = state.heatmapYear;
  const scope = state.pieScope;
  const selectedMonth = state.pieMonth;

  const subtitleEl = document.getElementById('piePeriodSubtitle');
  if (subtitleEl) {
    subtitleEl.textContent =
      scope === 'month'
        ? `Dữ liệu kỳ: Tháng ${pad2(selectedMonth)}/${year}`
        : `Dữ liệu kỳ: Toàn bộ năm ${year}`;
  }

  const groupsList = getAllGroupsSorted();
  const groupCountMap = {};
  const groupTypeLookup = {};
  groupsList.forEach((g) => {
    groupCountMap[g.maNhomCongViec] = 0;
    groupTypeLookup[g.maNhomCongViec] = g.loaiCongViec || 'Cá nhân';
  });

  const typeCountMap = {
    'Cá nhân': 0,
    'Công ty': 0
  };

  let totalTasks = 0;
  state.tasks.forEach((t) => {
    const parsed = parseTaskDMY(t.ngayThucHien);
    if (!parsed || parsed.y !== year) return;
    if (scope === 'month' && parsed.m !== selectedMonth) return;

    if (groupCountMap[t.nhomCongViec] === undefined) {
      groupCountMap[t.nhomCongViec] = 0;
    }
    groupCountMap[t.nhomCongViec] += 1;

    const gType = groupTypeLookup[t.nhomCongViec] || 'Cá nhân';
    typeCountMap[gType] = (typeCountMap[gType] || 0) + 1;
    totalTasks += 1;
  });

  const groupItems = groupsList.map((g, i) => {
    const count = groupCountMap[g.maNhomCongViec] || 0;
    const pct = totalTasks > 0 ? (count / totalTasks) * 100 : 0;
    return {
      name: g.tenNhomCongViec,
      count,
      pct,
      color: PIE_PALETTE[i % PIE_PALETTE.length]
    };
  });

  drawDonutSvg(
    groupItems,
    totalTasks,
    document.getElementById('pieChartContainer'),
    document.getElementById('pieLegendContainer')
  );

  const typeItems = ['Cá nhân', 'Công ty'].map((typeName) => {
    const count = typeCountMap[typeName] || 0;
    const pct = totalTasks > 0 ? (count / totalTasks) * 100 : 0;
    return {
      name: typeName,
      count,
      pct,
      color: TYPE_COLORS[typeName]
    };
  });

  drawDonutSvg(
    typeItems,
    totalTasks,
    document.getElementById('typePieChartContainer'),
    document.getElementById('typePieLegendContainer')
  );
}

function drawDonutSvg(items, totalTasks, chartContainer, legendContainer) {
  legendContainer.innerHTML = items
    .map(
      (it) => `
      <div class="pie-legend-row">
        <div class="pie-legend-left">
          <span class="pie-color-swatch" style="background:${it.color};"></span>
          <span>${escapeHtml(it.name)}</span>
        </div>
        <div class="pie-legend-right">
          <span class="pie-count-badge">${it.count} việc</span>
          <span class="pie-pct-badge">${it.pct.toFixed(1)}%</span>
        </div>
      </div>
    `
    )
    .join('');

  if (totalTasks === 0) {
    chartContainer.innerHTML = `<div class="pie-empty-state">Chưa có công việc nào trong kỳ này</div>`;
    return;
  }

  const nonZeroItems = items.filter((it) => it.count > 0);
  const cx = 105;
  const cy = 105;
  const r = 92;

  let slicesSvg = '';
  if (nonZeroItems.length === 1) {
    const only = nonZeroItems[0];
    slicesSvg = `
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${only.color}" class="pie-slice">
        <title>${escapeHtml(only.name)}: ${only.count} công việc (100%)</title>
      </circle>
    `;
  } else {
    let currentAngle = -Math.PI / 2;
    nonZeroItems.forEach((it) => {
      const sliceAngle = (it.count / totalTasks) * Math.PI * 2;
      const endAngle = currentAngle + sliceAngle;

      const x1 = cx + r * Math.cos(currentAngle);
      const y1 = cy + r * Math.sin(currentAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArcFlag = sliceAngle > Math.PI ? 1 : 0;

      const pathData = [
        `M ${cx} ${cy}`,
        `L ${x1.toFixed(3)} ${y1.toFixed(3)}`,
        `A ${r} ${r} 0 ${largeArcFlag} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`,
        'Z'
      ].join(' ');

      slicesSvg += `
        <path d="${pathData}" fill="${it.color}" stroke="#ffffff" stroke-width="2" class="pie-slice">
          <title>${escapeHtml(it.name)}: ${it.count} công việc (${it.pct.toFixed(1)}%)</title>
        </path>
      `;

      currentAngle = endAngle;
    });
  }

  chartContainer.innerHTML = `
    <svg width="210" height="210" viewBox="0 0 210 210">
      ${slicesSvg}
      <circle cx="${cx}" cy="${cy}" r="48" fill="#ffffff"></circle>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="21" font-weight="800" fill="#0f172a">${totalTasks}</text>
      <text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64748b">CÔNG VIỆC</text>
    </svg>
  `;
}

/* ==========================================================================
   TRANG CÀI ĐẶT NHÓM CÔNG VIỆC
   ========================================================================== */

function renderGroupsPage() {
  const tbody = document.getElementById('groupsTableBody');
  if (state.groups.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#64748b;">Chưa có nhóm công việc nào.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.groups
    .map(
      (g) => `
      <tr>
        <td><strong>${escapeHtml(g.tenNhomCongViec)}</strong></td>
        <td>${getGroupTypeBadgeHtml(g.loaiCongViec)}</td>
        <td>${g.thuTuHienThi}</td>
        <td>
          <span class="${g.trangThaiSuDung ? 'badge-active' : 'badge-inactive'}">
            ${g.trangThaiSuDung ? 'TRUE (Đang hiển thị)' : 'FALSE (Đang ẩn)'}
          </span>
        </td>
        <td>
          <div class="group-actions-cell">
            <button type="button" class="btn-outline" data-edit-group="${escapeHtml(g.maNhomCongViec)}">Chỉnh sửa</button>
            <button type="button" class="btn-danger" data-delete-group="${escapeHtml(g.maNhomCongViec)}">Xoá</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('[data-edit-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grp = state.groups.find((g) => g.maNhomCongViec === btn.dataset.editGroup);
      if (grp) openGroupModal(grp);
    });
  });

  tbody.querySelectorAll('[data-delete-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grp = state.groups.find((g) => g.maNhomCongViec === btn.dataset.deleteGroup);
      if (grp) handleDeleteGroup(grp);
    });
  });
}

function openGroupModal(group = null) {
  state.editingGroup = group;
  document.getElementById('groupModalError').classList.add('hidden');

  if (group) {
    document.getElementById('groupModalTitle').textContent = 'Chỉnh sửa nhóm công việc';
    document.getElementById('groupCode').value = group.maNhomCongViec;
    document.getElementById('groupName').value = group.tenNhomCongViec;
    document.getElementById('groupOrder').value = group.thuTuHienThi;
    document.getElementById('groupActive').checked = group.trangThaiSuDung;

    const targetType = group.loaiCongViec === 'Công ty' ? 'Công ty' : 'Cá nhân';
    document.querySelectorAll('input[name="groupTypeRadio"]').forEach((r) => {
      r.checked = r.value === targetType;
    });

    document.getElementById('btnDeleteGroupInModal').classList.remove('hidden');
  } else {
    document.getElementById('groupModalTitle').textContent = 'Thêm nhóm công việc mới';
    document.getElementById('groupCode').value = '';
    document.getElementById('groupName').value = '';
    document.getElementById('groupOrder').value = state.groups.length + 1;
    document.getElementById('groupActive').checked = true;

    document.querySelectorAll('input[name="groupTypeRadio"]').forEach((r) => {
      r.checked = r.value === 'Cá nhân';
    });

    document.getElementById('btnDeleteGroupInModal').classList.add('hidden');
  }

  document.getElementById('groupModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('groupName').focus(), 40);
}

function closeGroupModal() {
  document.getElementById('groupModal').classList.add('hidden');
}

async function handleSaveGroupSubmit(e) {
  e.preventDefault();
  const errEl = document.getElementById('groupModalError');
  errEl.classList.add('hidden');

  const selectedRadio = document.querySelector('input[name="groupTypeRadio"]:checked');
  const loaiCongViec = selectedRadio ? selectedRadio.value : '';

  if (!loaiCongViec) {
    errEl.textContent = 'Vui lòng chọn Loại công việc (Cá nhân hoặc Công ty).';
    errEl.classList.remove('hidden');
    return;
  }

  const res = await callApi('saveGroup', {
    isEdit: Boolean(state.editingGroup),
    maNhomCongViec: document.getElementById('groupCode').value.trim(),
    tenNhomCongViec: document.getElementById('groupName').value.trim(),
    thuTuHienThi: Number(document.getElementById('groupOrder').value),
    trangThaiSuDung: document.getElementById('groupActive').checked,
    loaiCongViec
  });

  if (!res.success) {
    errEl.textContent = res.message || 'Không thể lưu nhóm công việc.';
    errEl.classList.remove('hidden');
    return;
  }

  state.groups = res.groups || [];
  populateHeatmapGroupFilter();
  closeGroupModal();
  renderCurrentPage();
}

async function handleDeleteGroup(group) {
  const confirmed = await openConfirmPopup({
    title: 'Xoá nhóm công việc',
    message: `Bạn có chắc chắn muốn xoá nhóm "${group.tenNhomCongViec}"? Nhóm đang chứa công việc hoặc mục tiêu năm sẽ không thể xoá.`,
    confirmLabel: 'Xoá nhóm'
  });
  if (!confirmed) return;

  closeGroupModal();
  const res = await callApi('deleteGroup', { maNhomCongViec: group.maNhomCongViec });

  if (!res || !res.success) {
    openGroupModal(group);
    const errEl = document.getElementById('groupModalError');
    errEl.textContent = (res && res.message) || 'Không thể xoá nhóm công việc.';
    errEl.classList.remove('hidden');
    return;
  }

  state.groups = res.groups || [];
  populateHeatmapGroupFilter();
  renderCurrentPage();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}