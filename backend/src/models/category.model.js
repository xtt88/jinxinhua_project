const { getPool } = require("../config/database");

const CATEGORY_COLUMNS = "id, parent_id, name, level, attribute_schema";

function parseAttributeSchema(value) {
  if (value == null) {
    return null;
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
        ? parsed
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

function formatCategoryRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    attribute_schema: parseAttributeSchema(row.attribute_schema),
  };
}

async function findAll() {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${CATEGORY_COLUMNS} FROM categories ORDER BY level ASC, id ASC`
  );
  return rows.map(formatCategoryRow);
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatCategoryRow(rows[0] || null);
}

async function create({ name, parent_id, level, attribute_schema }) {
  const pool = getPool();
  const schemaJson =
    attribute_schema === undefined || attribute_schema === null
      ? null
      : JSON.stringify(attribute_schema);
  const [result] = await pool.query(
    "INSERT INTO categories (name, parent_id, level, attribute_schema) VALUES (?, ?, ?, ?)",
    [name, parent_id, level, schemaJson]
  );
  return findById(result.insertId);
}

async function update(id, { name, attribute_schema }) {
  const pool = getPool();
  const fields = [];
  const params = [];

  if (name !== undefined) {
    fields.push("name = ?");
    params.push(name);
  }
  if (attribute_schema !== undefined) {
    fields.push("attribute_schema = ?");
    params.push(
      attribute_schema === null ? null : JSON.stringify(attribute_schema)
    );
  }

  if (fields.length > 0) {
    params.push(id);
    await pool.query(
      `UPDATE categories SET ${fields.join(", ")} WHERE id = ?`,
      params
    );
  }

  return findById(id);
}

async function updateName(id, name) {
  return update(id, { name });
}

async function deleteById(id) {
  const pool = getPool();
  const [result] = await pool.query("DELETE FROM categories WHERE id = ?", [
    id,
  ]);
  return result.affectedRows > 0;
}

async function countChildren(parentId) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT COUNT(*) AS cnt FROM categories WHERE parent_id = ?",
    [parentId]
  );
  return Number(rows[0].cnt);
}

async function countProductsByCategoryId(categoryId) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?",
    [categoryId]
  );
  return Number(rows[0].cnt);
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  updateName,
  deleteById,
  countChildren,
  countProductsByCategoryId,
};
