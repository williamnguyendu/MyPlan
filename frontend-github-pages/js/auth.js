function updateLoginYearProgress() {
  const now = getVietnamNow();
  const year = now.getFullYear();
  const totalDays = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
  const dayOfYear = Math.floor((new Date(year, now.getMonth(), now.getDate()) - new Date(year, 0, 1)) / 86400000) + 1;
  const remainingDays = Math.max(0, totalDays - dayOfYear);
  const elapsedPct = ((dayOfYear / totalDays) * 100).toFixed(1);

  document.getElementById('loginYearTitle').textContent = year;
  document.getElementById('loginYearPctBadge').textContent = `${elapsedPct}%`;
  document.getElementById('loginDaysRemaining').textContent = remainingDays;
  document.getElementById('loginTodayDateText').textContent = `${WEEKDAY_NAMES[now.getDay()]}, ${formatDateDMY(now)}`;
  document.getElementById('loginYearProgressBar').style.width = `${elapsedPct}%`;
  document.getElementById('loginDaysElapsed').textContent = dayOfYear;
  document.getElementById('loginTotalDaysInYear').textContent = totalDays;
}

function prefillRememberedCredentials() {
  try {
    const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved.expiresAt || Date.now() > saved.expiresAt) { localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED); return; }
    document.getElementById('loginUsername').value = saved.u || '';
    document.getElementById('loginPassword').value = atob(saved.p || '');
    document.getElementById('rememberMe').checked = true;
  } catch (e) { localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED); }
}

function showLoginScreen() {
  state.user = null;
  state.loadedYears = new Set();
  updateLoginYearProgress();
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
  state.loadedYears = new Set([initData.year || getVietnamNow().getFullYear()]);

  const uname = state.user.tenDangNhap || 'U';
  document.getElementById('currentUserBadge').textContent = uname;
  document.getElementById('userAvatarChar').textContent = uname.charAt(0).toUpperCase();
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  populateGroupFilterSelects();
  switchPage('calendar');
}

function bindAuthEvents() {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnLoginSubmit');
    await withClickGuard('login', btn, async () => {
      const errBox = document.getElementById('loginError');
      errBox.classList.add('hidden');
      const tenDangNhap = document.getElementById('loginUsername').value.trim();
      const matKhau = document.getElementById('loginPassword').value;
      const remember = document.getElementById('rememberMe').checked;

      const res = await callApi('login', { tenDangNhap, matKhau }, true, 'Đang kiểm tra tài khoản...');
      if (!res.success) { errBox.textContent = res.message || 'Đăng nhập thất bại.'; errBox.classList.remove('hidden'); return; }

      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN, res.token);
      if (remember) {
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED, JSON.stringify({ u: tenDangNhap, p: btoa(matKhau), expiresAt: Date.now() + APP_CONFIG.REMEMBER_DAYS * 86400000 }));
      } else {
        localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
      }
      const initRes = await callApi('getInitData', { year: getVietnamNow().getFullYear() }, true, 'Đang tải kế hoạch năm hiện tại...');
      if (initRes.success) enterWorkspace(initRes);
    });
  });

  document.getElementById('btnLogout').addEventListener('click', async () => {
    const btn = document.getElementById('btnLogout');
    await withClickGuard('logout', btn, async () => {
      await callApi('logout', {}, false);
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
      showLoginScreen();
    });
  });
}