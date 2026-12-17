const DEADLINE_QUOTES = [
  'Đang pha ly cà phê để chạy deadline...',
  'Đang lục tìm dữ liệu năm mới, khoan bấm nhiều lần nhé...',
  'Chạy nhanh kẻo trễ deadline anh ơi!',
  'Đang gom toàn bộ việc từ Google Sheets về cho bạn...',
  'Sắp tới đích rồi, cố lên chút nữa thôi!'
];

let loaderTimer = null;
let loaderPct = 0;

function startDeadlineLoader(customMsg) {
  const loader = document.getElementById('globalLoader');
  const msgEl = document.getElementById('loaderMessage');
  const fillEl = document.getElementById('loaderProgressFill');
  const pctEl = document.getElementById('loaderPercentText');
  if (!loader) return;

  loaderPct = 12;
  if (msgEl) msgEl.textContent = customMsg || DEADLINE_QUOTES[Math.floor(Math.random() * DEADLINE_QUOTES.length)];
  if (fillEl) fillEl.style.width = `${loaderPct}%`;
  if (pctEl) pctEl.textContent = `${loaderPct}%`;
  loader.classList.remove('hidden');

  clearInterval(loaderTimer);
  loaderTimer = setInterval(() => {
    if (loaderPct < 88) {
      loaderPct += Math.floor(Math.random() * 14) + 5;
      if (loaderPct > 88) loaderPct = 88;
      if (fillEl) fillEl.style.width = `${loaderPct}%`;
      if (pctEl) pctEl.textContent = `${loaderPct}%`;
    }
  }, 220);
}

function finishDeadlineLoader() {
  clearInterval(loaderTimer);
  const loader = document.getElementById('globalLoader');
  const fillEl = document.getElementById('loaderProgressFill');
  const pctEl = document.getElementById('loaderPercentText');
  if (fillEl) fillEl.style.width = '100%';
  if (pctEl) pctEl.textContent = '100%';
  setTimeout(() => { if (loader) loader.classList.add('hidden'); }, 150);
}

async function callApi(action, payload = {}, showLoading = true, loadingMessage = '') {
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
    if (showLoading) finishDeadlineLoader();
  }
}