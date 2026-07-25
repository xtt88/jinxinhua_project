const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

/**
 * 物流核心场景测试矩阵（node:test）
 *
 * | 场景 | 用例 |
 * |------|------|
 * | 回调幂等（重复推送跳过业务、仍返回成功） | handleCallback 重复推送相同轨迹应幂等跳过 |
 * | 签收乐观锁（并发仅一次触发 complete/通知） | handleCallback 并发已签收回调仅一次触发签收副作用 |
 * | 签收乐观锁（顺序重复推送） | handleCallback 已签收顺序重复推送仅一次触发 completeFromLogistics |
 * | 签名/解析等基础能力 | kdniao.service.test.js（5 例） |
 */

describe("logistics.service", () => {
  let logisticsService;
  let memoryRepo;
  let kdniaoService;
  let orderModelPath;
  let orderNotifyPath;

  function reloadLogisticsService() {
    delete require.cache[require.resolve("../src/services/logistics.service.js")];
    logisticsService = require("../src/services/logistics.service");
  }

  function mockOrderModel({ findByOrderNo, completeFromLogistics }) {
    require.cache[orderModelPath] = {
      exports: {
        findByOrderNo,
        completeFromLogistics,
      },
    };
    reloadLogisticsService();
  }

  function mockOrderNotify(onNotify) {
    const original = require("../src/constants/orderNotifyEvent");
    require.cache[orderNotifyPath] = {
      exports: {
        notifyOrderStatusChange: onNotify,
        OrderNotifyEvent: original.OrderNotifyEvent,
      },
    };
    reloadLogisticsService();
  }

  function buildSignedCallbackBody(logisticCode, state, traces) {
    const requestData = JSON.stringify({
      Data: [{ LogisticCode: logisticCode, State: String(state), Traces: traces }],
    });
    const dataSign = kdniaoService.computeDataSign(requestData, "test-app-key");
    return { RequestData: requestData, DataSign: dataSign };
  }

  beforeEach(() => {
    process.env.LOGISTICS_REPO = "memory";
    process.env.KDNIAO_MOCK = "true";
    process.env.KDNIAO_APP_KEY = "test-app-key";
    process.env.KDNIAO_EBUSINESS_ID = "test-eid";

    orderModelPath = require.resolve("../src/models/order.model");
    orderNotifyPath = require.resolve("../src/services/orderNotify.service");

    delete require.cache[require.resolve("../src/config/kdniao.js")];
    delete require.cache[require.resolve("../src/repositories/index.js")];
    delete require.cache[require.resolve("../src/repositories/logisticsTrack.memory.js")];
    delete require.cache[require.resolve("../src/services/kdniao.service.js")];
    delete require.cache[require.resolve("../src/services/logistics.service.js")];
    delete require.cache[orderNotifyPath];

    memoryRepo = require("../src/repositories/logisticsTrack.memory");
    memoryRepo.__resetForTests();
    require("../src/repositories/index").__resetRepoForTests();

    kdniaoService = require("../src/services/kdniao.service");
    logisticsService = require("../src/services/logistics.service");
  });

  afterEach(() => {
    delete require.cache[orderModelPath];
    delete require.cache[orderNotifyPath];
  });

  it("自行配送订单 B 端应返回 no_tracking 结构", async () => {
    const data = await logisticsService.getLogisticsForOrder({
      order_no: "JX001",
      express_way: 1,
      status: "pending_receive",
    });
    assert.equal(data.no_tracking, true);
    assert.equal(data.state, null);
    assert.deepEqual(data.tracks, []);
    assert.equal(data.api_request_count, 0);
    assert.equal(data.is_subscribed, 0);
    assert.equal(data.subscribe_time, null);
  });

  it("快递订单 B 端应返回订阅监控字段", async () => {
    await memoryRepo.createOnShip({
      order_no: "JX-B1",
      logistic_code: "SF0002",
      shipper_code: "SF",
    });
    const subscribeTime = new Date("2026-07-01T10:00:00.000Z");
    await memoryRepo.updateByOrderNo("JX-B1", {
      state: 2,
      last_update_time: new Date(),
      is_subscribed: 1,
      subscribe_time: subscribeTime,
      api_request_count: 3,
      tracks_json: [
        { AcceptTime: "2026-07-01 10:00:00", AcceptStation: "已发车" },
      ],
    });

    const data = await logisticsService.getLogisticsForOrder({
      order_no: "JX-B1",
      express_way: 0,
      status: "pending_receive",
    });

    assert.equal(data.no_tracking, false);
    assert.equal(data.state, 2);
    assert.equal(data.api_request_count, 3);
    assert.equal(data.is_subscribed, 1);
    assert.equal(data.subscribe_time, subscribeTime);
  });

  it("C 端 getTracksForClient 仅返回 tracks，不含 state/last_update_time", async () => {
    await memoryRepo.createOnShip({
      order_no: "JX-C1",
      logistic_code: "SF0001",
      shipper_code: "SF",
    });
    await memoryRepo.updateByOrderNo("JX-C1", {
      state: 2,
      last_update_time: new Date(),
      tracks_json: [
        { AcceptTime: "2026-07-01 10:00:00", AcceptStation: "已发车" },
      ],
    });

    const data = await logisticsService.getTracksForClient({
      order_no: "JX-C1",
      express_way: 0,
      status: "pending_receive",
    });

    assert.equal(data.no_tracking, false);
    assert.equal(data.state, undefined);
    assert.equal(data.last_update_time, undefined);
    assert.equal(data.state_label, undefined);
    assert.deepEqual(data.tracks, [
      { time: "2026-07-01 10:00:00", station: "已发车" },
    ]);
  });

  it("C 端自行配送 getTracksForClient 仅返回 tracks + no_tracking", async () => {
    const data = await logisticsService.getTracksForClient({
      order_no: "JX-C2",
      express_way: 1,
      status: "pending_receive",
    });
    assert.equal(data.no_tracking, true);
    assert.deepEqual(data.tracks, []);
    assert.equal(data.state, undefined);
  });

  it("onOrderShipped 应写入 tracks 并订阅成功", async () => {
    await logisticsService.onOrderShipped({
      order_no: "JX100",
      express_way: 0,
      tracking_no: "SF123456",
      shipper_code: "SF",
      customer_name: "1234",
    });

    const track = await memoryRepo.findByOrderNo("JX100");
    assert.ok(track);
    assert.equal(track.logistic_code, "SF123456");
    assert.equal(track.shipper_code, "SF");
    assert.equal(track.is_subscribed, 1);
    assert.equal(track.api_request_count, 1);
  });

  it("handleCallback 重复推送相同轨迹应幂等跳过", async () => {
    await memoryRepo.createOnShip({
      order_no: "JX200",
      logistic_code: "YT999",
      shipper_code: "YTO",
    });
    await memoryRepo.updateByOrderNo("JX200", {
      tracks_json: [
        { AcceptTime: "2026-07-06 12:00:00", AcceptStation: "已揽收" },
      ],
      raw_state: 1,
      state: 1,
    });

    let completeCalls = 0;
    mockOrderModel({
      findByOrderNo: async () => ({
        id: 1,
        order_no: "JX200",
        status: "pending_receive",
      }),
      completeFromLogistics: async () => {
        completeCalls += 1;
        return { completed: false, order: { status: "pending_receive" } };
      },
    });

    const body = buildSignedCallbackBody("YT999", 1, [
      { AcceptTime: "2026-07-06 12:00:00", AcceptStation: "已揽收" },
    ]);

    const first = await logisticsService.handleCallback(body);
    const second = await logisticsService.handleCallback(body);

    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.equal(completeCalls, 0);

    const track = await memoryRepo.findByOrderNo("JX200");
    assert.equal(track.state, 1);
    assert.equal(track.raw_state, 1);
    assert.equal(track.tracks_json.length, 1);
  });

  it("handleCallback 已签收顺序重复推送仅一次触发 completeFromLogistics", async () => {
    await memoryRepo.createOnShip({
      order_no: "JX300",
      logistic_code: "SF888",
      shipper_code: "SF",
    });
    await memoryRepo.updateByOrderNo("JX300", { is_subscribed: 1 });

    let completeCalls = 0;
    mockOrderModel({
      findByOrderNo: async () => ({
        id: 99,
        order_no: "JX300",
        status: "pending_receive",
      }),
      completeFromLogistics: async () => {
        completeCalls += 1;
        return {
          completed: completeCalls === 1,
          order: { id: 99, order_no: "JX300", status: "completed" },
        };
      },
    });

    const body = buildSignedCallbackBody("SF888", 3, [
      { AcceptTime: "2026-07-07 09:00:00", AcceptStation: "已签收" },
    ]);

    await logisticsService.handleCallback(body);
    await logisticsService.handleCallback(body);

    assert.equal(completeCalls, 1);

    const track = await memoryRepo.findByOrderNo("JX300");
    assert.equal(track.state, 3);
    assert.equal(track.is_subscribed, 0);
  });

  it("handleCallback 并发已签收回调仅一次触发签收副作用", async () => {
    await memoryRepo.createOnShip({
      order_no: "JX301",
      logistic_code: "SF301",
      shipper_code: "SF",
    });
    await memoryRepo.updateByOrderNo("JX301", { is_subscribed: 1 });

    let completeCalls = 0;
    let notifyCalls = 0;
    let maxInFlightComplete = 0;
    let inFlightComplete = 0;
    let orderCompleted = false;

    mockOrderModel({
      findByOrderNo: async () => ({
        id: 101,
        order_no: "JX301",
        status: orderCompleted ? "completed" : "pending_receive",
      }),
      completeFromLogistics: async () => {
        completeCalls += 1;
        inFlightComplete += 1;
        maxInFlightComplete = Math.max(maxInFlightComplete, inFlightComplete);
        await new Promise((resolve) => setTimeout(resolve, 20));
        inFlightComplete -= 1;

        // 模拟 MySQL WHERE status='pending_receive'：仅首个提交者 affectedRows=1
        if (!orderCompleted) {
          orderCompleted = true;
          return {
            completed: true,
            order: { id: 101, order_no: "JX301", status: "completed" },
          };
        }
        return {
          completed: false,
          order: { id: 101, order_no: "JX301", status: "completed" },
        };
      },
    });

    mockOrderNotify(async () => {
      notifyCalls += 1;
    });

    const body = buildSignedCallbackBody("SF301", 3, [
      { AcceptTime: "2026-07-07 10:00:00", AcceptStation: "已签收" },
    ]);

    const [r1, r2] = await Promise.all([
      logisticsService.handleCallback(body),
      logisticsService.handleCallback(body),
    ]);

    assert.equal(r1.success, true);
    assert.equal(r2.success, true);
    assert.equal(completeCalls, 2, "并发下两次回调均可进入 completeFromLogistics");
    assert.equal(maxInFlightComplete, 2, "应观测到并发重叠");
    assert.equal(
      notifyCalls,
      1,
      "乐观锁：仅 affectedRows=1 的一次应触发 DELIVERED 通知"
    );

    const track = await memoryRepo.findByOrderNo("JX301");
    assert.equal(track.state, 3);
    assert.equal(track.is_subscribed, 0);
  });

  it("buildTracksFingerprint 相同轨迹应产生相同指纹", () => {
    const tracks = [
      { AcceptTime: "2026-07-06 10:00:00", AcceptStation: "揽收" },
    ];
    const a = logisticsService.buildTracksFingerprint(tracks);
    const b = logisticsService.buildTracksFingerprint(tracks);
    assert.equal(a, b);
  });
});
