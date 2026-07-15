"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const common_vendor = require("./common/vendor.js");
require("./test-main-console.js");
const uni_modules_uniStat_plugin = require("./uni_modules/uni-stat/plugin.js");
const store_index = require("./store/index.js");
const uni_modules_uniStat_utssdk_index = require("./uni_modules/uni-stat/utssdk/index.js");
const uni_modules_uniStat_utssdk_interface = require("./uni_modules/uni-stat/utssdk/interface.js");
const plugins_piniaAuth = require("./plugins/pinia-auth.js");
if (!Math) {
  "./pages/productlist/index.js";
  "./pages/home/index.js";
  "./pages/cart/index.js";
  "./pages/cart/confirm/index.js";
  "./pages/order/index.js";
  "./pages/order/search/index.js";
  "./pages/product/detail/index.js";
  "./pages/user/index.js";
  "./pages/user/addresses.js";
  "./pages/user/account-bind.js";
  "./pages/user/privacy.js";
  "./pages/user/profile.js";
  "./workers/helloWorkerTask.js";
  "./workers/sendableTransferWorker.js";
}
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "App",
  setup(__props, _a) {
    var __expose = _a.expose;
    common_vendor.onLaunch((res) => {
      store_index.updateGlobalData("launchOptions", res);
      store_index.setLifeCycleNum(store_index.state.lifeCycleNum + 1e3);
      console.log("App Launch");
      uni_modules_uniStat_utssdk_index.report(new uni_modules_uniStat_utssdk_interface.ReportOptions({
        complete: null,
        name: "uni-app-launch",
        options: res,
        success(res_data) {
          console.log(res_data);
        },
        fail(err) {
          console.log(err);
        }
      }));
      store_index.checkSystemTheme();
    });
    const getRedirectUrl = (scheme = null, ulink = null) => {
      let url = null;
      if (null != scheme && scheme.length > 0) {
        const PATHPRE = "redirect";
        let parts = null;
        let pos = scheme.search("//");
        if (pos > 0) {
          parts = scheme.substring(pos + 2);
        }
        if (null != parts && parts.startsWith(PATHPRE)) {
          url = parts.substring(PATHPRE.length);
        }
      } else if (null != ulink && ulink.length > 0) {
        const PATH = "ulink/redirect.html";
        let parts = ulink.split("?");
        if (parts.length > 1 && parts[0].endsWith(PATH) && parts[1].length > 0) {
          parts[1].split("&").forEach((e) => {
            let params = e.split("=");
            if (params.length > 1 && params[0].length > 0 && params[1].length > 0) {
              if ("url" == params[0]) {
                if (null == url) {
                  url = decodeURIComponent(params[1]);
                }
              }
            }
          });
        }
      }
      return url;
    };
    common_vendor.onAppShow((res) => {
      store_index.updateGlobalData("showOptions", res);
      let url = getRedirectUrl(res.appScheme, res.appLink);
      if (null != url) {
        common_vendor.index.navigateTo({
          url
        });
      }
      store_index.setLifeCycleNum(store_index.state.lifeCycleNum + 100);
      console.log("App Show");
      uni_modules_uniStat_utssdk_index.report(new uni_modules_uniStat_utssdk_interface.ReportOptions({
        options: null,
        complete: null,
        name: "uni-app-show",
        success(res_data) {
          console.log(res_data);
        },
        fail(err) {
          console.log(err);
        }
      }));
    });
    common_vendor.onAppHide(() => {
      store_index.setLifeCycleNum(store_index.state.lifeCycleNum - 100);
      console.log("App Hide");
      uni_modules_uniStat_utssdk_index.report(new uni_modules_uniStat_utssdk_interface.ReportOptions({
        options: null,
        complete: null,
        name: "uni-app-hide",
        success(res) {
          console.log(res);
        },
        fail(err) {
          console.log(err);
        }
      }));
    });
    common_vendor.onError((err = null) => {
      console.log("App Error", err);
      store_index.setLifeCycleNum(store_index.state.lifeCycleNum + 100);
      uni_modules_uniStat_utssdk_index.report(new uni_modules_uniStat_utssdk_interface.ReportOptions({
        complete: null,
        name: "uni-app-error",
        options: err,
        success(res) {
          console.log(res);
        },
        fail(err2) {
          console.log(err2);
        }
      }));
    });
    const increaseLifeCycleNum = () => {
      store_index.setLifeCycleNum(store_index.state.lifeCycleNum + 100);
      console.log("App increaseLifeCycleNum");
    };
    __expose({
      increaseLifeCycleNum
    });
    return () => {
    };
  }
});
const uniStatcollectItems = new common_vendor.UTSJSONObject({
  uniStatPageLog: true
});
const uniStatOptions = new common_vendor.UTSJSONObject({
  enable: false,
  debug: false,
  collectItems: uniStatcollectItems
});
function createApp() {
  const app = common_vendor.createSSRApp(_sfc_main);
  plugins_piniaAuth.setupPinia(app);
  app.use(uni_modules_uniStat_plugin.uniStat, uniStatOptions);
  return {
    app
  };
}
createApp().app.mount("#app");
exports.createApp = createApp;
