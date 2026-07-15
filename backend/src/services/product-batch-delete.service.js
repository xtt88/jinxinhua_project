const productModel = require("../models/product.model");

const REASON = {
  INVALID_ID: "无效的商品 id",
  NOT_FOUND: "商品不存在",
  HAS_SKUS: "商品下存在SKU，请先删除SKU",
};

/**
 * 解析并规范化 ID 列表：去重、分离合法与非法 ID。
 */
function normalizeIds(rawIds) {
  if (!Array.isArray(rawIds)) {
    return { validIds: [], invalidEntries: [] };
  }

  const seen = new Set();
  const validIds = [];
  const invalidEntries = [];

  for (const raw of rawIds) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) {
      invalidEntries.push({ id: raw, reason: REASON.INVALID_ID });
      continue;
    }
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    validIds.push(id);
  }

  return { validIds, invalidEntries };
}

/**
 * 保护模式：仅当商品下无任何 SKU 时才删除商品。
 * 使用事务保证「检查 SKU 数量 + 删除商品」的原子性。
 */
async function deleteProductProtected(productId) {
  const pool = require("../config/database").getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [skuRows] = await conn.query(
      "SELECT COUNT(*) AS cnt FROM skus WHERE product_id = ?",
      [productId]
    );
    const skuCount = Number(skuRows[0].cnt);

    if (skuCount > 0) {
      await conn.rollback();
      return { ok: false, reason: REASON.HAS_SKUS };
    }

    const [result] = await conn.query("DELETE FROM products WHERE id = ?", [
      productId,
    ]);

    if (result.affectedRows === 0) {
      await conn.rollback();
      return { ok: false, reason: REASON.NOT_FOUND };
    }

    await conn.commit();
    return { ok: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 级联模式：删除商品及其名下全部 SKU（复用已有事务方法）。
 */
async function deleteProductCascade(productId) {
  const existing = await productModel.findById(productId);
  if (!existing) {
    return { ok: false, reason: REASON.NOT_FOUND };
  }

  await productModel.deleteWithSkus(productId);
  return { ok: true };
}

/**
 * 批量删除商品，采用部分成功模型。
 * @param {{ ids: unknown[], cascade?: boolean }} params
 * @returns {Promise<{ successIds: number[], failed: Array<{ id: unknown, reason: string }> }>}
 */
async function batchDelete({ ids, cascade = false }) {
  const { validIds, invalidEntries } = normalizeIds(ids);
  const successIds = [];
  const failed = [...invalidEntries];

  for (const productId of validIds) {
    const existing = await productModel.findById(productId);
    if (!existing) {
      failed.push({ id: productId, reason: REASON.NOT_FOUND });
      continue;
    }

    // cascade=true：级联模式，直接删除商品及全部 SKU
    // cascade=false（默认）：保护模式，存在 SKU 则拒绝删除
    const result = cascade
      ? await deleteProductCascade(productId)
      : await deleteProductProtected(productId);

    if (result.ok) {
      successIds.push(productId);
    } else {
      failed.push({ id: productId, reason: result.reason });
    }
  }

  return { successIds, failed };
}

module.exports = {
  batchDelete,
  normalizeIds,
  REASON,
};
