/**
 * WebSocket 单例管理器
 * - 安全关闭（code: 1000）
 * - 连接状态锁，防止重复 connect
 * - 指数退避重连（开发环境默认关闭自动重连）
 *
 * 用法：
 *   import socketManager from '@/utils/socket/socket-manager.js'
 *   await socketManager.connect({ url: 'wss://...' })
 *   onUnload 时：socketManager.destroy()
 */

/** @typedef {'idle' | 'connecting' | 'open' | 'closing' | 'closed'} SocketStatus */

const CLOSE_CODE_NORMAL = 1000;
const DEFAULT_RECONNECT_MAX = 5;
const DEFAULT_RECONNECT_BASE_MS = 1000;
const DEFAULT_RECONNECT_MAX_MS = 30000;

function isDevEnv() {
  try {
    return typeof process !== "undefined" && process.env?.NODE_ENV === "development";
  } catch {
    return false;
  }
}

function isIgnorableCloseError(errMsg) {
  const msg = String(errMsg || "");
  return (
    msg.includes("closeSocket:fail") ||
    msg.includes("The code must be either 1000") ||
    msg.includes("1006 is neither")
  );
}

/**
 * 安全关闭 SocketTask，忽略微信底层对非法 close code 的系统报错
 * @param {UniApp.SocketTask | null | undefined} task
 * @param {{ code?: number, reason?: string }} [options]
 */
export function safeCloseSocket(task, options = {}) {
  if (!task || typeof task.close !== "function") {
    return;
  }

  const code = options.code ?? CLOSE_CODE_NORMAL;
  const reason = options.reason ?? "normal closure";

  try {
    task.close({
      code,
      reason,
      success() {
        /* 正常关闭 */
      },
      fail(err) {
        if (!isIgnorableCloseError(err?.errMsg)) {
          console.warn("[socket] close fail:", err?.errMsg || err);
        }
      },
    });
  } catch (err) {
    if (!isIgnorableCloseError(err?.message || err)) {
      console.warn("[socket] close exception:", err);
    }
  }
}

class SocketManager {
  constructor() {
    /** @type {UniApp.SocketTask | null} */
    this.task = null;
    /** @type {SocketStatus} */
    this.status = "idle";
    this.isConnecting = false;
    this.manualClose = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.url = "";
    this.connectOptions = null;
    this.messageHandlers = new Set();
    this.openHandlers = new Set();
    this.closeHandlers = new Set();
    this.errorHandlers = new Set();

    /** 开发环境默认禁用自动重连，避免热重载时死循环 */
    this.autoReconnect = !isDevEnv();
    this.reconnectMax = DEFAULT_RECONNECT_MAX;
  }

  getSocketStatus() {
    return this.status;
  }

  /**
   * @param {{ url: string, protocols?: string[], header?: object, autoReconnect?: boolean }} options
   */
  connect(options) {
    const url = options?.url;
    if (!url) {
      return Promise.reject(new Error("WebSocket url 不能为空"));
    }

    if (this.isConnecting || this.status === "open") {
      return Promise.resolve(this.task);
    }

    this.manualClose = false;
    this.url = url;
    this.connectOptions = { ...options };
    if (typeof options.autoReconnect === "boolean") {
      this.autoReconnect = options.autoReconnect;
    }

    this.isConnecting = true;
    this.status = "connecting";

    return new Promise((resolve, reject) => {
      try {
        const task = uni.connectSocket({
          url,
          protocols: options.protocols,
          header: options.header,
          multiple: true,
          fail: (err) => {
            this.isConnecting = false;
            this.status = "closed";
            reject(new Error(err?.errMsg || "connectSocket fail"));
          },
        });

        this.task = task;
        this.bindTaskEvents(task, resolve, reject);
      } catch (err) {
        this.isConnecting = false;
        this.status = "closed";
        reject(err);
      }
    });
  }

  bindTaskEvents(task, resolveConnect, rejectConnect) {
    let settled = false;

    task.onOpen(() => {
      this.isConnecting = false;
      this.status = "open";
      this.reconnectAttempts = 0;
      this.openHandlers.forEach((fn) => {
        try {
          fn();
        } catch {
          /* ignore */
        }
      });
      if (!settled) {
        settled = true;
        resolveConnect(task);
      }
    });

    task.onMessage((res) => {
      this.messageHandlers.forEach((fn) => {
        try {
          fn(res);
        } catch {
          /* ignore */
        }
      });
    });

    task.onError((err) => {
      this.errorHandlers.forEach((fn) => {
        try {
          fn(err);
        } catch {
          /* ignore */
        }
      });
      if (!settled) {
        settled = true;
        this.isConnecting = false;
        this.status = "closed";
        rejectConnect(new Error(err?.errMsg || "socket error"));
      }
    });

    task.onClose((res) => {
      this.isConnecting = false;
      this.status = "closed";
      this.task = null;

      this.closeHandlers.forEach((fn) => {
        try {
          fn(res);
        } catch {
          /* ignore */
        }
      });

      if (!this.manualClose && this.autoReconnect) {
        this.scheduleReconnect();
      }
    });
  }

  scheduleReconnect() {
    if (!this.url || this.reconnectAttempts >= this.reconnectMax) {
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delay = Math.min(
      DEFAULT_RECONNECT_BASE_MS * 2 ** this.reconnectAttempts,
      DEFAULT_RECONNECT_MAX_MS
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      if (this.manualClose || !this.url) return;
      this.connect({ ...this.connectOptions, url: this.url }).catch(() => {
        /* 下一次 onClose 会继续退避 */
      });
    }, delay);
  }

  send(data) {
    if (!this.task || this.status !== "open") {
      return Promise.reject(new Error("WebSocket 未连接"));
    }
    return new Promise((resolve, reject) => {
      this.task.send({
        data,
        success: resolve,
        fail: reject,
      });
    });
  }

  /**
   * 安全关闭并清理实例（页面 onUnload 时调用）
   */
  destroy(reason = "page unload") {
    this.manualClose = true;
    this.autoReconnect = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.task) {
      this.status = "closing";
      safeCloseSocket(this.task, { code: CLOSE_CODE_NORMAL, reason });
      this.task = null;
    }

    this.isConnecting = false;
    this.status = "idle";
    this.url = "";
    this.connectOptions = null;
    this.reconnectAttempts = 0;
  }

  onMessage(handler) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onOpen(handler) {
    this.openHandlers.add(handler);
    return () => this.openHandlers.delete(handler);
  }

  onClose(handler) {
    this.closeHandlers.add(handler);
    return () => this.closeHandlers.delete(handler);
  }

  onError(handler) {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }
}

const socketManager = new SocketManager();

export default socketManager;
export { SocketManager, CLOSE_CODE_NORMAL };
