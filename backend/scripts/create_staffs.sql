/**
 * staffs 员工表（B 端登录）
 * 密码建议写入 scrypt$hash（见 admin.model.hashPassword）；
 * 仍兼容历史明文 password_hash 以便迁移。
 */
CREATE TABLE IF NOT EXISTS `staffs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(64) DEFAULT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(20) NOT NULL DEFAULT 'staff' COMMENT 'staff|admin|boss',
  `is_active` TINYINT NOT NULL DEFAULT 1,
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_staffs_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
