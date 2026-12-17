const STATUS_TRANSITIONS = {
  'Chưa thực hiện': ['Chưa thực hiện', 'Đang thực hiện'],
  'Đang thực hiện': ['Chưa thực hiện', 'Đang thực hiện', 'Đã hoàn thành'],
  'Đã hoàn thành': ['Đang thực hiện', 'Đã hoàn thành']
};

const WEEKDAY_NAMES = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const PIE_PALETTE = ['#2563eb', '#06b6d4', '#0ea5e9', '#6366f1', '#14b8a6', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ec4899'];
const TYPE_COLORS = { 'Cá nhân': '#06b6d4', 'Công ty': '#2563eb' };

function getVietnamNow() {
  const now = new Date();
  return new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 7 * 3600000);
}

const initNowVN = getVietnamNow();

const state = {
  user: null, groups: [], tasks: [], goals: [], goalTasks: [],
  activePage: 'calendar', calendarMode: 'week', anchorDate: initNowVN,
  goalsYear: initNowVN.getFullYear(), heatmapYear: initNowVN.getFullYear(),
  heatmapGroupFilter: 'ALL', lineChartGroupFilter: 'ALL',
  pieScope: 'month', pieMonth: initNowVN.getMonth() + 1,
  editingTask: null, currentModalBaseStatus: 'Chưa thực hiện', currentModalSelectedStatus: 'Chưa thực hiện', taskSelectedGoalIds: [],
  editingGoal: null, goalModalBaseStatus: 'Chưa thực hiện', goalModalSelectedStatus: 'Chưa thực hiện', goalLinkedTaskIds: [],
  editingGroup: null, pendingSyncCount: 0
};

let confirmResolver = null;
let codeSeqCounter = 0;

function pad2(n) { return String(n).padStart(2, '0'); }
function formatDateDMY(d) { return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`; }
function dmyToIso(dmy) { const p = String(dmy || '').split('/'); return p.length === 3 ? `${p[2]}-${pad2(p[1])}-${pad2(p[0])}` : ''; }
function isoToDmy(iso) { const p = String(iso || '').split('-'); return p.length === 3 ? `${pad2(p[2])}/${pad2(p[1])}/${p[0]}` : ''; }
function parseTaskDMY(str) {
  const p = String(str || '').split('/');
  if (p.length !== 3) return null;
  const d = parseInt(p[0], 10), m = parseInt(p[1], 10), y = parseInt(p[2], 10);
  return isNaN(d) || isNaN(m) || isNaN(y) ? null : { d, m, y };
}
function getYearFromIsoDate(iso) { const y = parseInt(String(iso || '').split('-')[0], 10); return isNaN(y) ? getVietnamNow().getFullYear() : y; }
function generatePreviewCode(prefix) {
  const d = new Date(getVietnamNow().getTime() + (codeSeqCounter++ % 5) * 1000);
  return `${prefix}-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}
function getMondayOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  return d;
}
function updateLiveClock() {
  const d = getVietnamNow();
  const el = document.getElementById('currentClock');
  if (el) el.textContent = `${formatDateDMY(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function setSyncStatus(delta) {
  state.pendingSyncCount = Math.max(0, state.pendingSyncCount + delta);
  const badge = document.getElementById('syncIndicator');
  if (badge) badge.classList.toggle('hidden', state.pendingSyncCount === 0);
}
function openConfirmPopup({ title, message, confirmLabel = 'Xác nhận xoá' }) {
  document.getElementById('confirmModalTitle').textContent = title || 'Xác nhận xoá';
  document.getElementById('confirmModalMessage').textContent = message || '';
  document.getElementById('btnConfirmAccept').textContent = confirmLabel;
  document.getElementById('confirmModal').classList.remove('hidden');
  return new Promise((resolve) => { confirmResolver = resolve; });
}
function closeConfirmPopup(result) {
  document.getElementById('confirmModal').classList.add('hidden');
  if (confirmResolver) { const fn = confirmResolver; confirmResolver = null; fn(Boolean(result)); }
}
function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}
function getActiveGroupsSorted() {
  return state.groups.filter((g) => g.trangThaiSuDung === true).sort((a, b) => a.thuTuHienThi !== b.thuTuHienThi ? a.thuTuHienThi - b.thuTuHienThi : a.tenNhomCongViec.localeCompare(b.tenNhomCongViec, 'vi'));
}
function getAllGroupsSorted() {
  return [...state.groups].sort((a, b) => a.thuTuHienThi !== b.thuTuHienThi ? a.thuTuHienThi - b.thuTuHienThi : a.tenNhomCongViec.localeCompare(b.tenNhomCongViec, 'vi'));
}
function getStatusClass(st) { return st === 'Đang thực hiện' ? 'status-doing' : st === 'Đã hoàn thành' ? 'status-done' : 'status-todo'; }
function getGroupTypeBadgeHtml(loai) { return `<span class="group-type-mini ${loai === 'Công ty' ? 'type-company' : 'type-personal'}">${escapeHtml(loai || 'Cá nhân')}</span>`; }
function computeTaskProgressStats(taskIds) {
  const taskMap = {}; state.tasks.forEach((t) => { taskMap[t.maCongViec] = t; });
  let todo = 0, doing = 0, done = 0;
  taskIds.forEach((id) => {
    const t = taskMap[id]; if (!t) return;
    if (t.trangThai === 'Đã hoàn thành') done++; else if (t.trangThai === 'Đang thực hiện') doing++; else todo++;
  });
  const total = todo + doing + done;
  return { total, todo, doing, done, todoPct: total ? (todo / total) * 100 : 0, doingPct: total ? (doing / total) * 100 : 0, donePct: total ? (done / total) * 100 : 0 };
}
function getLinkedTaskIdsOfGoal(maMT) { return state.goalTasks.filter((l) => l.maMucTieu === maMT).map((l) => l.maCongViec); }
function getLinkedGoalIdsOfTask(maCV) { return state.goalTasks.filter((l) => l.maCongViec === maCV).map((l) => l.maMucTieu); }

state.loadedYears = new Set();
const inFlightGuards = new Set();

/**
 * Chống click đúp nhiều lần vào cùng một nút/hành động
 */
async function withClickGuard(guardKey, btnEl, asyncFn) {
  if (inFlightGuards.has(guardKey)) return;
  inFlightGuards.add(guardKey);
  if (btnEl) btnEl.disabled = true;
  try {
    await asyncFn();
  } finally {
    inFlightGuards.delete(guardKey);
    if (btnEl) btnEl.disabled = false;
  }
}

/**
 * Chỉ tải dữ liệu của một năm khi năm đó chưa từng được tải về trình duyệt
 */
async function ensureYearLoaded(year) {
  const y = Number(year);
  if (!y || state.loadedYears.has(y)) return true;

  const res = await callApi('getYearData', { year: y }, true, `Đang chạy deadline lấy dữ liệu năm ${y}...`);
  if (!res || !res.success) return false;

  // Gộp dữ liệu năm mới tải vào state (chống trùng theo mã khoá chính)
  const taskMap = new Map(state.tasks.map((t) => [t.maCongViec, t]));
  (res.tasks || []).forEach((t) => taskMap.set(t.maCongViec, t));
  state.tasks = Array.from(taskMap.values());

  const goalMap = new Map(state.goals.map((g) => [g.maMucTieu, g]));
  (res.goals || []).forEach((g) => goalMap.set(g.maMucTieu, g));
  state.goals = Array.from(goalMap.values());

  const linkMap = new Map(state.goalTasks.map((l) => [`${l.maMucTieu}__${l.maCongViec}`, l]));
  (res.goalTasks || []).forEach((l) => linkMap.set(`${l.maMucTieu}__${l.maCongViec}`, l));
  state.goalTasks = Array.from(linkMap.values());

  state.loadedYears.add(y);
  return true;
}