"use strict";
const common_vendor = require("../common/vendor.js");
const utils_request = require("../utils/request.js");
const config_index = require("../config/index.js");
const stores_user = require("../stores/user.js");
utils_request.configureRequest({ baseURL: config_index.API_BASE_URL });
function setupPinia(app) {
  const pinia = common_vendor.createPinia();
  app.use(pinia);
  const userStore = stores_user.useUserStore();
  if (!userStore.token) {
    userStore.setAuth({
      token: config_index.DEV_AUTH_TOKEN,
      userInfo: {
        id: 1,
        openid: "openid_123456",
        nickname: "亲爱的用户",
        phone: "18961996199"
      }
    });
  }
  utils_request.setUnauthorizedHandler(() => {
    stores_user.useUserStore().clearAuth();
  });
  return pinia;
}
exports.setupPinia = setupPinia;
