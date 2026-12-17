/**
 * Cấu hình kết nối tới Web App của Google Apps Script
 * Thay GAS_WEB_APP_URL bằng URL sau khi Deploy Apps Script dưới dạng Web App
 */
const APP_CONFIG = {
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbzaku5SWvoEjIRoYLXNJcquq3ztGk5EcwPyMW0AwSTjYkMYs1XGUNvHdCQd0QeS_VEI/exec',
  STORAGE_KEYS: {
    SESSION_TOKEN: 'myplan_session_token',
    REMEMBER_CRED: 'myplan_remember_7d'
  },
  REMEMBER_DAYS: 7
};