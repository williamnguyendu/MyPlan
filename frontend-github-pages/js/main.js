async function switchPage(page) {
  state.activePage = page;
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
  ['goals', 'calendar', 'stats', 'groups'].forEach((p) => {
    document.getElementById('page' + p.charAt(0).toUpperCase() + p.slice(1)).classList.toggle('hidden', page !== p);
  });
  await renderCurrentPage();
}

async function renderCurrentPage() {
  if (state.activePage === 'goals') {
    await ensureYearLoaded(state.goalsYear);
    renderGoalsPage();
  } else if (state.activePage === 'calendar') {
    await ensureYearLoaded(state.anchorDate.getFullYear());
    renderCalendarPage();
  } else if (state.activePage === 'stats') {
    await ensureYearLoaded(state.heatmapYear);
    renderStatsPage();
  } else if (state.activePage === 'groups') {
    renderGroupsPage();
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  updateLiveClock();
  updateLoginYearProgress();

  // Cập nhật đồng hồ & thanh tiến độ năm mỗi phút
  setInterval(() => {
    updateLiveClock();
    updateLoginYearProgress();
  }, 60000);

  // Kiểm tra qua ngày mới để tự động hiện Popup Chào mừng: 1 giờ / lần
  setInterval(() => {
    checkNewDayWelcomePopup();
  }, 60 * 60 * 1000);

  // Giữ phiên trên CacheService phía Server
  setInterval(() => {
    if (localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN) && state.user) {
      callApi('verifySession', {}, false);
    }
  }, 20 * 60 * 1000);

  initPieMonthOptions();
  initGoalMonthAndYearOptions();

  document.getElementById('btnConfirmCancel').addEventListener('click', () => closeConfirmPopup(false));
  document.getElementById('btnConfirmAccept').addEventListener('click', () => closeConfirmPopup(true));
  document.getElementById('btnToggleSidebar').addEventListener('click', () => document.getElementById('leftSidebar').classList.toggle('collapsed'));
  document.getElementById('brandHome').addEventListener('click', () => switchPage('calendar'));
  document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchPage(btn.dataset.page)));

  bindAuthEvents();
  bindGoalEvents();
  bindCalendarEvents();
  bindStatsEvents();
  bindGroupEvents();

  prefillRememberedCredentials();
  window.addEventListener('session-expired', showLoginScreen);

  // F5/Refresh trang: truyền isFreshLogin = false để không bật lại popup chào mừng nếu đã hiện trong ngày
  if (localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN)) {
    const res = await callApi('getInitData', { year: getVietnamNow().getFullYear() }, true, 'Đang tải kế hoạch năm hiện tại...');
    if (res && res.success) {
      enterWorkspace(res, false);
      return;
    }
  }
  showLoginScreen();
});