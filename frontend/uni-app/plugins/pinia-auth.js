import { createPinia } from "pinia";
import { configureRequest, setUnauthorizedHandler } from "@/utils/request.js";
import { API_BASE_URL, DEV_AUTH_TOKEN } from "@/config/index.js";
import { useUserStore } from "@/stores/user.js";

configureRequest({ baseURL: API_BASE_URL });

/**
 * 注册 Pinia，并在 401 时同步清空用户 store（与 request 清除 storage 一致）。
 * @param {import('vue').App} app
 */
export function setupPinia(app) {
  const pinia = createPinia();
  app.use(pinia);

  const userStore = useUserStore();
  // 本地联调：config 中配置了 DEV_AUTH_TOKEN 且本地尚无 token 时自动注入
  if (DEV_AUTH_TOKEN && !userStore.token) {
    userStore.setAuth({
      token: DEV_AUTH_TOKEN,
      userInfo: {
        id: 1,
        openid: "openid_123456",
        nickname: "亲爱的用户",
        phone: "18961996199",
      },
    });
  }

  setUnauthorizedHandler(() => {
    useUserStore().clearAuth();
  });
  return pinia;
}
