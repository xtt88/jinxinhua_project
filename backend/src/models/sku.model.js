const crypto = require("crypto");
const { getPool } = require("../config/database");

const SKU_COLUMNS = `id, product_id, attributes, price, stock, sku_code, images, is_default, status`;

function parseJsonObject(value) {
  if (value == null) {
    return {};
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parseJsonArray(value) {
  if (value == null) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseAttributes(value) {
  return parseJsonObject(value);
}

function parseImages(value) {
  return parseJsonArray(value);
}

function formatSkuRow(row) {
  if (!row) {
    return null;
  }
  const { attributes_hash, ...rest } = row;
  return {
    ...rest,
    attributes: parseAttributes(row.attributes),
    images: parseImages(row.images),
  };
}

function computeAttributesHash(attributes) {
  const sortedKeys = Object.keys(attributes).sort();
  const joined = sortedKeys.map((key) => String(attributes[key])).join("|");
  return crypto.createHash("sha256").update(joined).digest("hex");
}

function validateAttributesAgainstSchema(schemaKeys, attributes) {
  if (
    attributes === undefined ||
    attributes === null ||
    typeof attributes !== "object" ||
    Array.isArray(attributes)
  ) {
    return { ok: false, message: "attributes 必须为 JSON 对象" };
  }

  const keys = Array.isArray(schemaKeys) ? schemaKeys : [];
  if (keys.length === 0) {
    return { ok: true, value: attributes };
  }

  const actualKeys = Object.keys(attributes);
  const actualSet = new Set(actualKeys);

  const missing = keys.filter((key) => !actualSet.has(key));
  const emptyValues = keys.filter((key) => {
    const value = attributes[key];
    return value === undefined || value === null || String(value).trim() === "";
  });

  const problems = [];
  if (missing.length > 0) {
    problems.push(`缺少规格: ${missing.join(", ")}`);
  }
  if (emptyValues.length > 0) {
    problems.push(`规格值不能为空: ${emptyValues.join(", ")}`);
  }

  if (problems.length > 0) {
    return { ok: false, message: problems.join("；") };
  }

  return { ok: true, value: attributes };
}

function validateAttributesAgainstKeys(attributeKeys, attributes) {
  const keys = Array.isArray(attributeKeys) ? attributeKeys : [];

  if (
    attributes === undefined ||
    attributes === null ||
    typeof attributes !== "object" ||
    Array.isArray(attributes)
  ) {
    return { ok: false, message: "attributes 必须为 JSON 对象" };
  }

  const actualKeys = Object.keys(attributes);
  const expectedSet = new Set(keys);
  const actualSet = new Set(actualKeys);

  const missing = keys.filter((key) => !actualSet.has(key));
  const extra = actualKeys.filter((key) => !expectedSet.has(key));
  const emptyValues = keys.filter((key) => {
    const value = attributes[key];
    return value === undefined || value === null || String(value).trim() === "";
  });

  const problems = [];
  if (missing.length > 0) {
    problems.push(`缺少规格: ${missing.join(", ")}`);
  }
  if (extra.length > 0) {
    problems.push(`多余规格: ${extra.join(", ")}`);
  }
  if (emptyValues.length > 0) {
    problems.push(`规格值不能为空: ${emptyValues.join(", ")}`);
  }

  if (problems.length > 0) {
    return { ok: false, message: problems.join("；") };
  }

  return { ok: true, value: attributes };
}

async function syncMinPrice(productId, conn) {
  const db = conn || getPool();
  await db.query(
    `UPDATE products
     SET min_price = COALESCE(
       (SELECT MIN(price) FROM skus WHERE product_id = ?),
       0
     )
     WHERE id = ?`,
    [productId, productId]
  );
}

async function clearDefaultForProduct(productId, exceptId, conn) {
  const db = conn || getPool();
  if (exceptId) {
    await db.query(
      "UPDATE skus SET is_default = 0 WHERE product_id = ? AND id != ?",
      [productId, exceptId]
    );
  } else {
    await db.query("UPDATE skus SET is_default = 0 WHERE product_id = ?", [
      productId,
    ]);
  }
}

async function findByProductId(productId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${SKU_COLUMNS} FROM skus WHERE product_id = ? ORDER BY is_default DESC, id ASC`,
    [productId]
  );
  return rows.map(formatSkuRow);
}

async function findActiveByProductId(productId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${SKU_COLUMNS} FROM skus WHERE product_id = ? AND status = 1 ORDER BY id ASC`,
    [productId]
  );
  return rows.map(formatSkuRow);
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${SKU_COLUMNS} FROM skus WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatSkuRow(rows[0] || null);
}

async function countByProductId(productId) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT COUNT(*) AS cnt FROM skus WHERE product_id = ?",
    [productId]
  );
  return Number(rows[0].cnt);
}

async function findByProductIdAndHash(productId, attributesHash, conn) {
  const db = conn || getPool();
  const [rows] = await db.query(
    `SELECT id FROM skus WHERE product_id = ? AND attributes_hash = ? LIMIT 1`,
    [productId, attributesHash]
  );
  return rows[0] || null;
}

async function insertWithConn(data, conn) {
  const attributesJson = JSON.stringify(data.attributes || {});
  const imagesJson = JSON.stringify(data.images || []);
  const [result] = await conn.query(
    `INSERT INTO skus
       (product_id, attributes, attributes_hash, price, stock, sku_code, images, is_default, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.product_id,
      attributesJson,
      data.attributes_hash,
      data.price,
      data.stock,
      data.sku_code ?? null,
      imagesJson,
      data.is_default ?? 0,
      data.status ?? 1,
    ]
  );

  await syncMinPrice(data.product_id, conn);

  const productModel = require("./product.model");
  await productModel.mergeAttributeKeys(
    data.product_id,
    Object.keys(data.attributes || {}),
    conn
  );

  return result.insertId;
}

async function create(data) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const insertId = await insertWithConn(data, conn);
    await conn.commit();
    return findById(insertId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function batchCreate(productId, skusList) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const hasDefault = skusList.some((s) => Number(s.is_default) === 1);
    if (hasDefault) {
      await clearDefaultForProduct(productId, null, conn);
    }

    const insertedIds = [];
    for (const sku of skusList) {
      const attributesJson = JSON.stringify(sku.attributes || {});
      const [result] = await conn.query(
        `INSERT INTO skus
           (product_id, attributes, price, stock, sku_code, is_default, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          productId,
          attributesJson,
          sku.price,
          sku.stock,
          sku.sku_code ?? null,
          Number(sku.is_default) === 1 ? 1 : 0,
          sku.status ?? 1,
        ]
      );
      insertedIds.push(result.insertId);
    }

    await syncMinPrice(productId, conn);
    await conn.commit();

    const created = [];
    for (const id of insertedIds) {
      const row = await findById(id);
      if (row) {
        created.push(row);
      }
    }
    return created;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function updateById(id, data) {
  const pool = getPool();
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (Number(data.is_default) === 1) {
      await clearDefaultForProduct(existing.product_id, id, conn);
    }

    await conn.query(
      `UPDATE skus
       SET price = ?, stock = ?, sku_code = ?,
           is_default = ?, status = ?
       WHERE id = ?`,
      [
        data.price,
        data.stock,
        data.sku_code ?? null,
        Number(data.is_default) === 1 ? 1 : 0,
        data.status,
        id,
      ]
    );

    await syncMinPrice(existing.product_id, conn);
    await conn.commit();

    return findById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function deleteById(id) {
  const pool = getPool();
  const existing = await findById(id);
  if (!existing) {
    return false;
  }

  const skuCount = await countByProductId(existing.product_id);
  if (skuCount <= 1) {
    return { forbidden: true };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM skus WHERE id = ?", [id]);

    if (Number(existing.is_default) === 1) {
      const [rows] = await conn.query(
        "SELECT id FROM skus WHERE product_id = ? ORDER BY id ASC LIMIT 1",
        [existing.product_id]
      );
      if (rows[0]) {
        await conn.query("UPDATE skus SET is_default = 1 WHERE id = ?", [
          rows[0].id,
        ]);
      }
    }

    await syncMinPrice(existing.product_id, conn);
    await conn.commit();
    return { forbidden: false, deleted: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  findByProductId,
  findActiveByProductId,
  findById,
  findByProductIdAndHash,
  countByProductId,
  create,
  insertWithConn,
  batchCreate,
  updateById,
  deleteById,
  parseAttributes,
  parseImages,
  computeAttributesHash,
  validateAttributesAgainstSchema,
  validateAttributesAgainstKeys,
};
