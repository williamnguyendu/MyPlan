const MOTIVATIONAL_QUOTES = [
  'Mỗi bước tiến nhỏ hôm nay đều đưa bạn gần hơn đến mục tiêu lớn ngày mai.',
  'Kỷ luật là cây cầu nối giữa mục tiêu và thành tựu.',
  'Đừng chờ đợi thời điểm hoàn hảo, hãy bắt đầu và làm cho nó trở nên hoàn hảo.',
  'Hôm nay là cơ hội mới để viết tiếp phiên bản tốt hơn của chính bạn.',
  'Tập trung vào điều quan trọng nhất, từng việc một rồi mọi thứ sẽ xong.',
  'Thành công là tổng hợp của những nỗ lực nhỏ lặp lại mỗi ngày.',
  'Hãy làm những việc khó trước, những việc dễ sẽ tự khắc hoàn thành.',
  'Một kế hoạch rõ ràng giúp bạn đi nhanh hơn và ít áp lực hơn.',
  'Đừng so sánh mình với người khác, hãy so sánh với chính mình của hôm qua.',
  'Sự kiên trì luôn đánh bại tài năng khi tài năng thiếu sự kiên trì.',
  'Hoàn thành quan trọng hơn hoàn hảo.',
  'Hãy biến áp lực thành động lực và biến mục tiêu thành hành động.',
  'Thời gian trôi qua rất nhanh, hãy dùng nó cho những việc thật sự xứng đáng.',
  'Một ngày năng suất bắt đầu từ một tâm trí rõ ràng và một danh sách gọn gàng.',
  'Cứ tiến lên dù chậm, vẫn nhanh hơn rất nhiều so với đứng yên.',
  'Giới hạn duy nhất tồn tại là giới hạn bạn tự đặt ra cho bản thân.',
  'Năng lượng tích cực sẽ kéo theo những kết quả tích cực.',
  'Không có bí mật nào cho thành công, chỉ có chuẩn bị, chăm chỉ và học hỏi.',
  'Hôm nay bạn gieo nỗ lực, ngày mai bạn sẽ gặt hái thành quả.',
  'Mọi việc lớn lao đều bắt đầu từ việc dám thực hiện bước đầu tiên.',
  'Đừng để những việc nhỏ chưa xong làm phân tâm cả ngày dài của bạn.',
  'Hãy tự hào về từng gạch đầu dòng bạn đã hoàn thành hôm nay.',
  'Bình tĩnh xử lý từng đầu việc, bạn làm tốt hơn mình nghĩ rất nhiều.',
  'Đặt ra mục tiêu rõ ràng là bạn đã đi được nửa chặng đường.',
  'Hãy ưu tiên tiến bộ mỗi ngày thay vì chờ đợi một cú bứt phá.',
  'Mỗi công việc hoàn thành là một lần bạn chiến thắng sự trì hoãn.',
  'Hành động ngay hôm nay để ngày mai của bạn trở nên nhẹ nhàng hơn.',
  'Sự tập trung cao độ trong 1 giờ giá trị hơn cả ngày làm việc xao nhãng.',
  'Tin vào khả năng của mình và bắt tay vào làm việc thôi nào!',
  'Chúc bạn một ngày làm việc thật hiệu quả, suôn sẻ và tràn đầy năng lượng!'
];

const WELCOME_STORAGE_KEY = 'myplan_last_welcome_date';

function getTodayStrVN() {
  return formatDateDMY(getVietnamNow());
}

function showWelcomePopup() {
  const modal = document.getElementById('welcomeModal');
  if (!modal) return;

  const now = getVietnamNow();
  const todayStr = formatDateDMY(now);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  localStorage.setItem(WELCOME_STORAGE_KEY, todayStr);

  const uname = state.user?.tenDangNhap || 'bạn';
  document.getElementById('welcomeDateBadge').textContent = `${WEEKDAY_NAMES[now.getDay()]}, ${todayStr}`;
  document.getElementById('welcomeTitle').textContent = `Chào mừng ${uname}!`;
  document.getElementById('welcomeQuote').textContent =
    `"${MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)]}"`;

  const todayTasks = state.tasks.filter((t) => t.ngayThucHien === todayStr);
  document.getElementById('welcomeTodayTotalBadge').textContent = `${todayTasks.length} công việc`;

  const groupMap = {};
  state.groups.forEach((g) => { groupMap[g.maNhomCongViec] = g.tenNhomCongViec; });

  const countByGroup = {};
  todayTasks.forEach((t) => {
    const gId = t.nhomCongViec || 'OTHER';
    countByGroup[gId] = (countByGroup[gId] || 0) + 1;
  });

  const groupListEl = document.getElementById('welcomeGroupStatsList');
  const entries = Object.entries(countByGroup);
  if (!entries.length) {
    groupListEl.innerHTML = `<div class="welcome-empty-note">Hôm nay bạn chưa có công việc nào được lên lịch.</div>`;
  } else {
    groupListEl.innerHTML = entries
      .map(([gId, cnt]) => `<div class="welcome-group-row"><span>${escapeHtml(groupMap[gId] || gId)}</span><span class="welcome-group-count">${cnt} việc</span></div>`)
      .join('');
  }

  const overdueTasks = state.tasks.filter((t) => {
    if (t.trangThai === 'Đã hoàn thành') return false;
    const p = parseTaskDMY(t.ngayThucHien);
    if (!p) return false;
    return new Date(p.y, p.m - 1, p.d).getTime() < todayMidnight;
  });

  const overdueBox = document.getElementById('welcomeOverdueBox');
  if (overdueTasks.length > 0) {
    document.getElementById('welcomeOverdueTitle').textContent =
      `Còn ${overdueTasks.length} công việc chưa hoàn thành từ các ngày trước`;
    document.getElementById('welcomeOverdueDesc').textContent =
      'Các công việc này đang được đánh dấu viền đỏ trên lịch. Hãy kiểm tra và cập nhật lại ngày thực hiện hoặc trạng thái nhé!';
    overdueBox.classList.remove('hidden');
  } else {
    overdueBox.classList.add('hidden');
  }

  modal.classList.remove('hidden');
}

function checkNewDayWelcomePopup() {
  if (!state.user) return;
  const todayStr = getTodayStrVN();
  const lastShown = localStorage.getItem(WELCOME_STORAGE_KEY) || '';
  if (lastShown !== todayStr) showWelcomePopup();
}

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
  document.getElementById('welcomeModal')?.classList.add('hidden');
  document.getElementById('changePasswordModal')?.classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
  prefillRememberedCredentials();
}

function enterWorkspace(initData, isFreshLogin = false) {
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

  if (isFreshLogin) showWelcomePopup();
  else checkNewDayWelcomePopup();
}

function openChangePasswordModal() {
  document.getElementById('cpCurrentPassword').value = '';
  document.getElementById('cpNewPassword').value = '';
  document.getElementById('cpConfirmPassword').value = '';
  document.getElementById('changePwError').classList.add('hidden');
  document.getElementById('changePasswordModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('cpCurrentPassword').focus(), 40);
}

function closeChangePasswordModal() {
  document.getElementById('changePasswordModal')?.classList.add('hidden');
}

function bindAuthEvents() {
  document.getElementById('btnCloseWelcome')?.addEventListener('click', () => {
    document.getElementById('welcomeModal')?.classList.add('hidden');
  });

  document.getElementById('btnOpenChangePassword')?.addEventListener('click', openChangePasswordModal);
  document.getElementById('btnCloseChangePwModal')?.addEventListener('click', closeChangePasswordModal);
  document.getElementById('btnCancelChangePw')?.addEventListener('click', closeChangePasswordModal);

  document.getElementById('changePasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSubmitChangePw');
    await withClickGuard('changePassword', btn, async () => {
      const errBox = document.getElementById('changePwError');
      errBox.classList.add('hidden');

      const currentPassword = document.getElementById('cpCurrentPassword').value;
      const newPassword = document.getElementById('cpNewPassword').value;
      const confirmPassword = document.getElementById('cpConfirmPassword').value;

      if (newPassword !== confirmPassword) {
        errBox.textContent = 'Hai lần nhập mật khẩu mới không giống nhau.';
        errBox.classList.remove('hidden');
        return;
      }
      if (newPassword === currentPassword) {
        errBox.textContent = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
        errBox.classList.remove('hidden');
        return;
      }

      const res = await callApi(
        'changePassword',
        { currentPassword, newPassword, confirmPassword },
        true,
        'Đang cập nhật mật khẩu mới...'
      );

      if (!res || !res.success) {
        errBox.textContent = (res && res.message) || 'Không thể đổi mật khẩu.';
        errBox.classList.remove('hidden');
        return;
      }

      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
      closeChangePasswordModal();
      showLoginScreen();
    });
  });

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnLoginSubmit');
    await withClickGuard('login', btn, async () => {
      const errBox = document.getElementById('loginError');
      errBox.classList.add('hidden');
      const tenDangNhap = document.getElementById('loginUsername').value.trim();
      const matKhau = document.getElementById('loginPassword').value;
      const remember = document.getElementById('rememberMe').checked;

      // Bước 1: Xác thực (giữ nguyên loading mở xuyên suốt không bị tắt giữa chừng)
      const res = await callApi('login', { tenDangNhap, matKhau }, true, 'Đang xác thực tài khoản...', true);
      if (!res || !res.success) {
        finishDeadlineLoader();
        errBox.textContent = (res && res.message) || 'Đăng nhập thất bại.';
        errBox.classList.remove('hidden');
        return;
      }

      localStorage.setItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN, res.token);
      if (remember) {
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED, JSON.stringify({ u: tenDangNhap, p: btoa(matKhau), expiresAt: Date.now() + APP_CONFIG.REMEMBER_DAYS * 86400000 }));
      } else {
        localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.REMEMBER_CRED);
      }

      // Bước 2: Tải dữ liệu trang chính trong cùng 1 phiên loading mượt mà
      updateLoaderProgress(55, 'Đang tải kế hoạch năm hiện tại...');
      const initRes = await callApi('getInitData', { year: getVietnamNow().getFullYear() }, true, 'Đang tải kế hoạch năm hiện tại...', true);

      if (initRes && initRes.success) {
        enterWorkspace(initRes, true);
      } else {
        errBox.textContent = (initRes && initRes.message) || 'Không thể tải dữ liệu kế hoạch.';
        errBox.classList.remove('hidden');
      }
      finishDeadlineLoader();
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