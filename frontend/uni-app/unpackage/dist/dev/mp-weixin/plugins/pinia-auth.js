"use strict";
const common_vendor = require("../common/vendor.js");
const utils_request = require("../utils/request.js");
const config_index = require("../config/index.js");
const stores_user = require("../stores/user.js");
utils_request.configureRequest({ baseURL: config_index.API_BASE_URL });
function setupPinia(app) {
  const pinia = common_vendor.createPinia();
  app.use(pinia);
  utils_request.setUnauthorizedHandler(() => {
    stores_user.useUserStore().clearAuth();
  });
  return pinia;
}
exports.setupPinia = setupPinia;
//# sourceMappingURL=../../.sourcemap/mp-weixin/plugins/pinia-auth.js.map
