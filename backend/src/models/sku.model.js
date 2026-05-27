const { getPool } = require("../config/database");

const SKU_COLUMNS = `id, product_id, attributes, price, stock, sku_code, is_default, status`;

function parseAttributes(value) {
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

function formatSkuRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    attributes: parseAttributes(row.attributes),
  };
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

    const attributesJson = JSON.stringify(data.attributes || {});
    await conn.query(
      `UPDATE skus
       SET attributes = ?, price = ?, stock = ?, sku_code = ?,
           is_default = ?, status = ?
       WHERE id = ?`,
      [
        attributesJson,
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
  findById,
  countByProductId,
  batchCreate,
  updateById,
  deleteById,
  parseAttributes,
};
