/**
 * Gửi request POST sang Google Apps Script bằng Content-Type text/plain
 * để tránh trình duyệt chặn CORS Preflight (OPTIONS)
 */
async function callApi(action, payload = {}, showLoading = true) {
  const loader = document.getElementById('globalLoader');
  if (showLoading && loader) loader.classList.remove('hidden');

  try {
    const token = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN) || '';
    const response = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action,
        token,
        payload
      })
    });

    const result = await response.json();

    if (result && result.unauthorized) {
      localStorage.removeItem(APP_CONFIG.STORAGE_KEYS.SESSION_TOKEN);
      window.dispatchEvent(new CustomEvent('session-expired'));
    }

    return result;
  } catch (error) {
    return {
      success: false,
      message: 'Không thể kết nối máy chủ Google Apps Script. Kiểm tra lại URL trong config.js.'
    };
  } finally {
    if (showLoading && loader) loader.classList.add('hidden');
  }
}