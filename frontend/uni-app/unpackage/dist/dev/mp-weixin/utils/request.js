"use strict";
const common_vendor = require("../common/vendor.js");
const config = {
  baseURL: "",
  tokenKey: "token",
  /** 需在 pages.json 注册；无登录页时可先 configure({ loginPage: '...' }) */
  loginPage: "/pages/login/login"
};
let redirectingToLogin = false;
let unauthorizedHandler = null;
function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === "function" ? fn : null;
}
function configureRequest(partial) {
  Object.assign(config, partial);
}
function getTokenStorageKey() {
  return config.tokenKey;
}
function getStoredToken() {
  try {
    const t = common_vendor.index.getStorageSync(config.tokenKey);
    return typeof t === "string" ? t : t ? String(t) : "";
  } catch {
    return "";
  }
}
function joinURL(base, path) {
  if (!path)
    return path;
  if (/^https?:\/\//i.test(path))
    return path;
  const b = (base || "").replace(/\/+$/, "");
  const p = path.replace(/^\/+/, "");
  return b ? `${b}/${p}` : `/${p}`;
}
function goLogin() {
  if (redirectingToLogin)
    return;
  redirectingToLogin = true;
  try {
    common_vendor.index.removeStorageSync(config.tokenKey);
  } catch {
  }
  if (unauthorizedHandler) {
    try {
      unauthorizedHandler();
    } catch {
    }
  }
  common_vendor.index.showToast({ title: "登录已失效，请重新登录", icon: "none", duration: 2e3 });
  const url = config.loginPage.startsWith("/") ? config.loginPage : `/${config.loginPage}`;
  setTimeout(() => {
    common_vendor.index.reLaunch({
      url,
      complete: () => {
        redirectingToLogin = false;
      },
      fail: () => {
        redirectingToLogin = false;
      }
    });
  }, 300);
}
function request(options) {
  const { skipAuth, skip401Redirect, header = {}, url, ...rest } = options;
  const token = skipAuth ? "" : getStoredToken();
  const mergedHeader = { ...header };
  if (token && !skipAuth) {
    mergedHeader.Authorization = `Bearer ${token}`;
  }
  const finalUrl = joinURL(config.baseURL, url);
  return new Promise((resolve, reject) => {
    common_vendor.index.request({
      ...rest,
      url: finalUrl,
      header: mergedHeader,
      success(res) {
        if (res.statusCode === 401 && !skip401Redirect) {
          goLogin();
          const err2 = new Error(
            res.data && (res.data.message || res.data.msg) || "未授权"
          );
          err2.response = res;
          reject(err2);
          return;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res);
          return;
        }
        const err = new Error(
          res.data && (res.data.message || res.data.msg) || `请求失败 (${res.statusCode})`
        );
        err.response = res;
        reject(err);
      },
      fail(err) {
        reject(err);
      }
    });
  });
}
exports.configureRequest = configureRequest;
exports.getTokenStorageKey = getTokenStorageKey;
exports.request = request;
exports.setUnauthorizedHandler = setUnauthorizedHandler;
//# sourceMappingURL=../../.sourcemap/mp-weixin/utils/request.js.map
