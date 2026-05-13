/**
 * 封装 uni.request：默认带 Bearer token，401 清理登录态并跳转登录页。
 * 登录/注册等接口请传 skipAuth: true；不希望 401 触发跳转时传 skip401Redirect: true。
 */

const config = {
  baseURL: "",
  tokenKey: "token",
  /** 需在 pages.json 注册；无登录页时可先 configure({ loginPage: '...' }) */
  loginPage: "/pages/login/login",
};

let redirectingToLogin = false;

/** @type {(() => void) | null} */
let unauthorizedHandler = null;

/** 401 时除清 storage 外额外回调（例如 Pinia 清空内存态） */
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === "function" ? fn : null;
}

export function configureRequest(partial) {
  Object.assign(config, partial);
}

/** 与 Pinia 等共享的本地 token 存储键 */
export function getTokenStorageKey() {
  return config.tokenKey;
}

function getStoredToken() {
  try {
    const t = uni.getStorageSync(config.tokenKey);
    return typeof t === "string" ? t : t ? String(t) : "";
  } catch {
    return "";
  }
}

function joinURL(base, path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const b = (base || "").replace(/\/+$/, "");
  const p = path.replace(/^\/+/, "");
  return b ? `${b}/${p}` : `/${p}`;
}

function goLogin() {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  try {
    uni.removeStorageSync(config.tokenKey);
  } catch {
    /* ignore */
  }
  if (unauthorizedHandler) {
    try {
      unauthorizedHandler();
    } catch {
      /* ignore */
    }
  }
  uni.showToast({ title: "登录已失效，请重新登录", icon: "none", duration: 2000 });
  const url = config.loginPage.startsWith("/") ? config.loginPage : `/${config.loginPage}`;
  setTimeout(() => {
    uni.reLaunch({
      url,
      complete: () => {
        redirectingToLogin = false;
      },
      fail: () => {
        redirectingToLogin = false;
      },
    });
  }, 300);
}

/**
 * @param {UniApp.RequestOptions} options
 * @param {boolean} [options.skipAuth] 为 true 时不附加 Authorization
 * @param {boolean} [options.skip401Redirect] 为 true 时 401 只 reject，不跳转
 * @returns {Promise<UniApp.RequestSuccessCallbackResult>}
 */
export function request(options) {
  const { skipAuth, skip401Redirect, header = {}, url, ...rest } = options;
  const token = skipAuth ? "" : getStoredToken();

  const mergedHeader = { ...header };
  if (token && !skipAuth) {
    mergedHeader.Authorization = `Bearer ${token}`;
  }

  const finalUrl = joinURL(config.baseURL, url);

  return new Promise((resolve, reject) => {
    uni.request({
      ...rest,
      url: finalUrl,
      header: mergedHeader,
      success(res) {
        if (res.statusCode === 401 && !skip401Redirect) {
          goLogin();
          const err = new Error(
            (res.data && (res.data.message || res.data.msg)) || "未授权"
          );
          err.response = res;
          reject(err);
          return;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res);
          return;
        }
        const err = new Error(
          (res.data && (res.data.message || res.data.msg)) || `请求失败 (${res.statusCode})`
        );
        err.response = res;
        reject(err);
      },
      fail(err) {
        reject(err);
      },
    });
  });
}

export default request;
