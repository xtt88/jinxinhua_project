import { createPinia } from "pinia";
import { configureRequest, setUnauthorizedHandler } from "@/utils/request.js";
import { API_BASE_URL } from "@/config/index.js";
import { useUserStore } from "@/stores/user.js";

configureRequest({ baseURL: API_BASE_URL });

/**
 * 注册 Pinia，并在 401 时同步清空用户 store（与 request 清除 storage 一致）。
 * @param {import('vue').App} app
 */
export function setupPinia(app) {
  const pinia = createPinia();
  app.use(pinia);
  setUnauthorizedHandler(() => {
    useUserStore().clearAuth();
  });
  return pinia;
}
