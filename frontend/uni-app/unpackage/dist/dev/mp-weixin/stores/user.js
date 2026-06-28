"use strict";
const common_vendor = require("../common/vendor.js");
const utils_request = require("../utils/request.js");
const USER_INFO_KEY = "auth_user_info";
function readToken() {
  try {
    const t = common_vendor.index.getStorageSync(utils_request.getTokenStorageKey());
    return typeof t === "string" ? t : t ? String(t) : "";
  } catch {
    return "";
  }
}
function readUserInfo() {
  try {
    const raw = common_vendor.index.getStorageSync(USER_INFO_KEY);
    if (raw == null || raw === "")
      return null;
    if (typeof raw === "object")
      return raw;
    if (typeof raw === "string")
      return JSON.parse(raw);
    return null;
  } catch {
    return null;
  }
}
function parseResponseData(data) {
  if (data == null)
    return null;
  if (typeof data === "object")
    return data;
  if (typeof data === "string") {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return null;
}
const useUserStore = common_vendor.defineStore("user", {
  state: () => ({
    token: readToken(),
    /** 后端 /api/auth/me 等返回的业务用户信息 */
    userInfo: readUserInfo()
  }),
  getters: {
    isLoggedIn: (s) => !!s.token
  },
  actions: {
    setToken(token) {
      this.token = token ? String(token) : "";
      try {
        const key = utils_request.getTokenStorageKey();
        if (this.token) {
          common_vendor.index.setStorageSync(key, this.token);
        } else {
          common_vendor.index.removeStorageSync(key);
        }
      } catch {
      }
    },
    setUserInfo(info) {
      this.userInfo = info;
      try {
        if (info != null) {
          common_vendor.index.setStorageSync(USER_INFO_KEY, typeof info === "string" ? info : JSON.stringify(info));
        } else {
          common_vendor.index.removeStorageSync(USER_INFO_KEY);
        }
      } catch {
      }
    },
    /** 登录成功：写入 token，可选同时写入用户信息 */
    setAuth(payload) {
      const { token, userInfo } = payload || {};
      if (token !== void 0)
        this.setToken(token);
      if (userInfo !== void 0)
        this.setUserInfo(userInfo);
    },
    clearAuth() {
      this.token = "";
      this.userInfo = null;
      try {
        common_vendor.index.removeStorageSync(utils_request.getTokenStorageKey());
        common_vendor.index.removeStorageSync(USER_INFO_KEY);
      } catch {
      }
    },
    /** GET /api/auth/me，需已 setToken */
    async fetchProfile() {
      if (!this.token) {
        this.setUserInfo(null);
        return null;
      }
      const res = await utils_request.request({ url: "/api/auth/me", method: "GET" });
      const data = parseResponseData(res.data);
      this.setUserInfo(data);
      return data;
    },
    /** 微信小程序 code 换 token，并拉取 profile */
    async wxLogin(code) {
      const res = await utils_request.request({
        url: "/api/auth/wx-login",
        method: "POST",
        data: { code },
        skipAuth: true
      });
      const data = parseResponseData(res.data);
      if (data && data.token) {
        this.setToken(data.token);
        await this.fetchProfile();
      }
      return data;
    }
  }
});
exports.useUserStore = useUserStore;
//# sourceMappingURL=../../.sourcemap/mp-weixin/stores/user.js.map
