/**
 * 页面级 WebSocket 生命周期绑定
 * 在 onUnload 时自动 destroy，避免幽灵连接
 *
 * 示例：
 *   import { useManagedSocket } from '@/composables/useManagedSocket.js'
 *   const { connect, send, destroy } = useManagedSocket()
 *   onLoad(async () => { await connect({ url: 'wss://...' }) })
 */

import { onUnload } from "@dcloudio/uni-app";
import socketManager from "@/utils/socket/socket-manager.js";

export function useManagedSocket() {
  onUnload(() => {
    socketManager.destroy("page onUnload");
  });

  return {
    connect: (options) => socketManager.connect(options),
    send: (data) => socketManager.send(data),
    destroy: (reason) => socketManager.destroy(reason),
    getStatus: () => socketManager.getSocketStatus(),
    onMessage: (handler) => socketManager.onMessage(handler),
    onOpen: (handler) => socketManager.onOpen(handler),
    onClose: (handler) => socketManager.onClose(handler),
    onError: (handler) => socketManager.onError(handler),
  };
}

export default useManagedSocket;
