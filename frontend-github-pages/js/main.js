function switchPage(page) {
  state.activePage = page;
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
  ['goals', 'calendar', 'stats', 'groups'].forEach((p) => {
    const id = 'page' + p.charAt(0).toUpperCase() + p.slice(1);
    document.getElementById(id).classList.toggle('hidden', page !== p);
  });
  renderCurrentPage();
}

function renderCurrentPage() {
  if (state.activePage === 'goals') renderGoalsPage();
  else if (state.activePage === 'calendar') renderCalendarPage();
  else if (state.activePage === 'stats') renderStatsPage();
  else if (state.activePage === 'groups') renderGroupsPage();
}

document.addEventListener('DOMContentLoaded', async () => {
  updateLiveClock();
  updateLoginYearProgress();
  setInterval(() => { updateLiveClock(); updateLoginYearProgress(); }, 60000);
  setInterval(() => { if (localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN) && state.user) callApi('verifySession', {}, false); }, 20 * 60 * 1000);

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

  if (localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN)) {
    const res = await callApi('getInitData', {});
    if (res && res.success) { enterWorkspace(res); return; }
  }
  showLoginScreen();
});