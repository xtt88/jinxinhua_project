const { getPool } = require("../config/database");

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

function parseMainImages(value) {
  return parseJsonArray(value);
}

function parseAttributeKeys(value) {
  return parseJsonArray(value);
}

function formatProductRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    main_images: parseMainImages(row.main_images),
    attribute_keys: parseAttributeKeys(row.attribute_keys),
  };
}

function buildListWhere(query) {
  const { category_id, status, keyword } = query;
  const conditions = [];
  const params = [];

  if (category_id !== undefined && category_id !== "") {
    conditions.push("category_id = ?");
    params.push(Number(category_id));
  }

  if (status !== undefined && status !== "") {
    conditions.push("status = ?");
    params.push(Number(status));
  }

  if (keyword !== undefined && String(keyword).trim()) {
    const escaped = String(keyword)
      .trim()
      .replace(/[%_\\]/g, "\\$&");
    conditions.push("(brand_name LIKE ? OR product_name LIKE ?)");
    params.push(`%${escaped}%`, `%${escaped}%`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  return { whereClause, params };
}

async function findList(query) {
  const pool = getPool();
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
  const offset = (page - 1) * pageSize;

  const { whereClause, params } = buildListWhere(query);

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM products ${whereClause}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.query(
    `SELECT id, category_id, brand_name, product_name, description, min_price, sales_count,
            main_images, attribute_keys, status, created_at, updated_at
     FROM products ${whereClause}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return {
    list: rows.map(formatProductRow),
    total,
    page,
    pageSize,
  };
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, category_id, brand_name, product_name, description, min_price, sales_count,
            main_images, attribute_keys, status, created_at, updated_at
     FROM products WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatProductRow(rows[0] || null);
}

function formatSkusForDetail(skus) {
  return skus.map((sku) => ({
    id: sku.id,
    price: sku.price,
    stock: sku.stock,
    images: sku.images,
    attributes: sku.attributes,
  }));
}

async function findDetailById(id) {
  const product = await findById(id);
  if (!product) {
    return null;
  }
  const skuModel = require("./sku.model");
  const skus = await skuModel.findActiveByProductId(id);
  return {
    ...product,
    skus: formatSkusForDetail(skus),
  };
}

async function findSkusByProductId(productId) {
  const skuModel = require("./sku.model");
  return skuModel.findByProductId(productId);
}

async function findByBrandAndProductName(brand_name, product_name, conn) {
  const db = conn || getPool();
  const [rows] = await db.query(
    `SELECT id, category_id, brand_name, product_name, description, min_price, sales_count,
            main_images, attribute_keys, status, created_at, updated_at
     FROM products
     WHERE brand_name = ? AND product_name = ?
     LIMIT 1`,
    [brand_name, product_name]
  );
  return formatProductRow(rows[0] || null);
}

async function insertWithConn(data, conn) {
  const mainImagesJson = JSON.stringify(data.main_images || []);
  const attributeKeysJson = JSON.stringify(data.attribute_keys || []);
  const [result] = await conn.query(
    `INSERT INTO products
       (category_id, brand_name, product_name, description, min_price, main_images, attribute_keys, status)
     VALUES (?, ?, ?, ?, 0, ?, ?, 0)`,
    [
      data.category_id,
      data.brand_name,
      data.product_name,
      data.description ?? null,
      mainImagesJson,
      attributeKeysJson,
    ]
  );
  return result.insertId;
}

async function create(data) {
  const pool = getPool();
  const insertId = await insertWithConn(data, pool);
  return findById(insertId);
}

async function updateById(id, data) {
  const pool = getPool();
  const mainImagesJson = JSON.stringify(data.main_images || []);
  await pool.query(
    `UPDATE products
     SET category_id = ?, brand_name = ?, product_name = ?, description = ?, main_images = ?
     WHERE id = ?`,
    [
      data.category_id,
      data.brand_name,
      data.product_name,
      data.description ?? null,
      mainImagesJson,
      id,
    ]
  );
  return findById(id);
}

async function updateStatus(id, status) {
  const pool = getPool();
  await pool.query("UPDATE products SET status = ? WHERE id = ?", [status, id]);
  return findById(id);
}

/**
 * 事务内累加销量（支付成功后调用）
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {number} productId
 * @param {number} quantity
 */
async function incrementSalesCountWithConn(conn, productId, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return;
  }
  await conn.query(
    `UPDATE products SET sales_count = sales_count + ? WHERE id = ?`,
    [qty, productId]
  );
}

async function mergeAttributeKeys(productId, newKeys, conn) {
  const db = conn || getPool();
  const [rows] = await db.query(
    "SELECT attribute_keys FROM products WHERE id = ? LIMIT 1",
    [productId]
  );
  if (!rows[0]) {
    return null;
  }

  const existing = parseAttributeKeys(rows[0].attribute_keys);
  const incoming = Array.isArray(newKeys) ? newKeys : [];
  const merged = [...new Set([...existing, ...incoming])];

  await db.query("UPDATE products SET attribute_keys = ? WHERE id = ?", [
    JSON.stringify(merged),
    productId,
  ]);

  return merged;
}

async function deleteWithSkus(id) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM skus WHERE product_id = ?", [id]);
    const [result] = await conn.query("DELETE FROM products WHERE id = ?", [
      id,
    ]);
    await conn.commit();
    return result.affectedRows > 0;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  findList,
  findById,
  findByBrandAndProductName,
  findDetailById,
  findSkusByProductId,
  create,
  insertWithConn,
  updateById,
  updateStatus,
  incrementSalesCountWithConn,
  mergeAttributeKeys,
  deleteWithSkus,
  parseMainImages,
  parseAttributeKeys,
};
