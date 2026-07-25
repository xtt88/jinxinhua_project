/**
 * 快递鸟轨迹查询：顺丰 / 中通 / 跨越需 CustomerName（寄件人尾号）
 * 已有库执行本脚本即可；新库可直接跑 create_shippers.sql
 */
UPDATE `shippers`
SET `require_customer_name` = 1, `updated_at` = CURRENT_TIMESTAMP
WHERE `code` IN ('SF', 'ZTO', 'KYSY');

INSERT INTO `shippers` (`code`, `name`, `require_customer_name`, `sort_order`, `is_active`) VALUES
  ('KYSY', '跨越速运', 1, 160, 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `require_customer_name` = VALUES(`require_customer_name`),
  `sort_order` = VALUES(`sort_order`),
  `is_active` = VALUES(`is_active`);
