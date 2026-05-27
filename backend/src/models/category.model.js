const { getPool } = require("../config/database");

async function findAll() {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT id, parent_id, name, level FROM categories ORDER BY level ASC, id ASC"
  );
  return rows;
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT id, parent_id, name, level FROM categories WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] || null;
}

async function create({ name, parent_id, level }) {
  const pool = getPool();
  const [result] = await pool.query(
    "INSERT INTO categories (name, parent_id, level) VALUES (?, ?, ?)",
    [name, parent_id, level]
  );
  return findById(result.insertId);
}

async function updateName(id, name) {
  const pool = getPool();
  await pool.query("UPDATE categories SET name = ? WHERE id = ?", [name, id]);
  return findById(id);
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
  updateName,
  deleteById,
  countChildren,
  countProductsByCategoryId,
};
