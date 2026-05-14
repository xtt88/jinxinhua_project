const WX_CODE2SESSION =
  "https://api.weixin.qq.com/sns/jscode2session";

function getWechatCredentials() {
  const appid =
    process.env.WECHAT_APPID || process.env.APPID;
  const secret =
    process.env.WECHAT_APP_SECRET ||
    process.env.APPSecret ||
    process.env.APP_SECRET;
  return { appid, secret };
}

/**
 * 使用小程序 login 拿到的 code 向微信换取 session
 * @param {string} code
 * @returns {Promise<{ openid: string, session_key: string, unionid?: string }>}
 */
async function exchangeJsCode(code) {
  const { appid, secret } = getWechatCredentials();
  if (!appid || !secret) {
    const err = new Error("未配置微信小程序 AppId 或 AppSecret");
    err.status = 500;
    throw err;
  }

  const url = new URL(WX_CODE2SESSION);
  url.searchParams.set("appid", appid);
  url.searchParams.set("secret", secret);
  url.searchParams.set("js_code", code);
  url.searchParams.set("grant_type", "authorization_code");

  const res = await fetch(url);
  if (!res.ok) {
    const err = new Error("请求微信接口失败");
    err.status = 502;
    throw err;
  }

  const data = await res.json();
  if (data.errcode) {
    const err = new Error(data.errmsg || `微信错误码 ${data.errcode}`);
    err.status = 400;
    err.errcode = data.errcode;
    throw err;
  }

  if (!data.openid) {
    const err = new Error("微信未返回 openid");
    err.status = 502;
    throw err;
  }
  console.log('model data', data)
  return data;
}

module.exports = {
  exchangeJsCode,
};
