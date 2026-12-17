const DEADLINE_QUOTES = [
  'Đang nạp nhiên liệu để phóng thẳng vào kế hoạch...',
  'Đang pha ly cà phê, chuẩn bị quét sạch deadline!',
  'Đang đồng bộ dữ liệu từ Google Sheets về cho bạn...',
  'Khoan bấm thêm nhé, tên lửa đang tăng tốc tối đa!',
  'Sắp cập bến rồi, chúc bạn một ngày làm việc năng suất!'
];

let loaderTimer = null;
let loaderPct = 0;

function startDeadlineLoader(customMsg, startPercent = 12) {
  const loader = document.getElementById('globalLoader');
  const msgEl = document.getElementById('loaderMessage');
  const fillEl = document.getElementById('loaderProgressFill');
  const pctEl = document.getElementById('loaderPercentText');
  if (!loader) return;

  if (loader.classList.contains('hidden')) {
    loaderPct = startPercent;
  } else {
    loaderPct = Math.max(loaderPct, startPercent);
  }

  if (msgEl) {
    msgEl.textContent = customMsg || DEADLINE_QUOTES[Math.floor(Math.random() * DEADLINE_QUOTES.length)];
  }
  if (fillEl) fillEl.style.width = `${loaderPct}%`;
  if (pctEl) pctEl.textContent = `${loaderPct}%`;
  loader.classList.remove('hidden');

  clearInterval(loaderTimer);
  loaderTimer = setInterval(() => {
    if (loaderPct < 90) {
      loaderPct += Math.floor(Math.random() * 10) + 4;
      if (loaderPct > 90) loaderPct = 90;
      if (fillEl) fillEl.style.width = `${loaderPct}%`;
      if (pctEl) pctEl.textContent = `${loaderPct}%`;
    }
  }, 240);
}

function updateLoaderProgress(percent, customMsg) {
  const msgEl = document.getElementById('loaderMessage');
  const fillEl = document.getElementById('loaderProgressFill');
  const pctEl = document.getElementById('loaderPercentText');
  loaderPct = Math.max(loaderPct, Math.min(99, percent));
  if (customMsg && msgEl) msgEl.textContent = customMsg;
  if (fillEl) fillEl.style.width = `${loaderPct}%`;
  if (pctEl) pctEl.textContent = `${loaderPct}%`;
}

function finishDeadlineLoader() {
  clearInterval(loaderTimer);
  const loader = document.getElementById('globalLoader');
  const fillEl = document.getElementById('loaderProgressFill');
  const pctEl = document.getElementById('loaderPercentText');
  if (fillEl) fillEl.style.width = '100%';
  if (pctEl) pctEl.textContent = '100%';
  setTimeout(() => {
    if (loader) loader.classList.add('hidden');
    loaderPct = 0;
  }, 180);
}

async function callApi(action, payload = {}, showLoading = true, loadingMessage = '', keepLoaderOpen = false) {
  if (showLoading) startDeadlineLoader(loadingMessage);
  try {
    const token = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN) || '';
    const response = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token, payload })
    });
    const result = await response.json();
    if (result && result.unauthorized) {
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
      window.dispatchEvent(new CustomEvent('session-expired'));
    }
    return result;
  } catch (error) {
    return { success: false, message: 'Không thể kết nối máy chủ Google Apps Script.' };
  } finally {
    if (showLoading && !keepLoaderOpen) finishDeadlineLoader();
  }
}