const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");

describe("kdniao.service", () => {
  let kdniaoService;
  const originalEnv = { ...process.env };

  before(() => {
    process.env.KDNIAO_APP_KEY = "test-app-key";
    delete require.cache[require.resolve("../src/config/kdniao.js")];
    delete require.cache[require.resolve("../src/services/kdniao.service.js")];
    kdniaoService = require("../src/services/kdniao.service");
  });

  after(() => {
    process.env = originalEnv;
  });

  it("computeDataSign 应符合 Base64(MD5(RequestData+AppKey))", () => {
    const requestData =
      '{"OrderCode":"","ShipperCode":"SF","LogisticCode":"1234567890"}';
    const appKey = "test-app-key";
    const md5Hex = crypto
      .createHash("md5")
      .update(requestData + appKey, "utf8")
      .digest("hex");
    const expected = Buffer.from(md5Hex, "utf8").toString("base64");

    assert.equal(kdniaoService.computeDataSign(requestData, appKey), expected);
  });

  it("verifyDataSign 应校验通过合法签名", () => {
    const requestData = '{"LogisticCode":"YT123","State":"2"}';
    const sign = kdniaoService.computeDataSign(requestData, "test-app-key");
    assert.equal(kdniaoService.verifyDataSign(requestData, sign), true);
  });

  it("verifyDataSign 应拒绝篡改后的签名", () => {
    const requestData = '{"LogisticCode":"YT123","State":"2"}';
    const sign = kdniaoService.computeDataSign(requestData, "test-app-key");
    assert.equal(kdniaoService.verifyDataSign(requestData, sign + "x"), false);
  });

  it("parseCallbackRequestData 应解析 URL 编码 JSON", () => {
    const payload = {
      PushTime: "2026-07-06 15:00:00",
      Data: [{ LogisticCode: "SF001", State: "2", Traces: [] }],
    };
    const encoded = encodeURIComponent(JSON.stringify(payload));
    const parsed = kdniaoService.parseCallbackRequestData(encoded);
    assert.equal(parsed.Data[0].LogisticCode, "SF001");
  });

  it("extractCallbackDataItem 应取 Data 数组首项", () => {
    const item = kdniaoService.extractCallbackDataItem({
      Data: [{ LogisticCode: "A", State: "1" }],
    });
    assert.equal(item.LogisticCode, "A");
  });
});
