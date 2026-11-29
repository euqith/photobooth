-- PhotoEZ Cloud SaaS & Photobooth Ledger — MySQL Schema
-- Dapat di-import langsung melalui phpMyAdmin / MySQL CLI di Hosting,
-- atau akan dibuat otomatis saat Cloud Server dijalankan.

CREATE DATABASE IF NOT EXISTS photoez_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE photoez_saas;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  name VARCHAR(191) NOT NULL,
  business_name VARCHAR(191) NOT NULL,
  role ENUM('SUPER_ADMIN', 'TENANT_ADMIN') NOT NULL DEFAULT 'TENANT_ADMIN',
  password_hash VARCHAR(255) NOT NULL,
  created_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id VARCHAR(64) PRIMARY KEY,
  status ENUM('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'PAUSED') NOT NULL DEFAULT 'TRIAL',
  plan_name VARCHAR(191) NOT NULL,
  max_devices INT NOT NULL DEFAULT 1,
  expires_at BIGINT NULL,
  paused_at BIGINT NULL,
  remaining_ms_when_paused BIGINT NULL,
  updated_at BIGINT NOT NULL,
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS device_licenses (
  license_key VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  machine_fingerprint VARCHAR(128) NULL,
  device_name VARCHAR(191) NULL,
  bound_at BIGINT NULL,
  last_heartbeat_at BIGINT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL,
  INDEX idx_lic_user (user_id),
  CONSTRAINT fk_lic_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS synced_sessions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NULL,
  license_key VARCHAR(64) NULL,
  template_id VARCHAR(64) NOT NULL,
  color_filter VARCHAR(32) NOT NULL DEFAULT 'original',
  pose_count INT NOT NULL DEFAULT 3,
  amount INT NOT NULL DEFAULT 0,
  voucher_code VARCHAR(64) NULL,
  payment_status VARCHAR(32) NOT NULL DEFAULT 'PAID',
  strip_url TEXT NULL,
  boomerang_url TEXT NULL,
  created_at BIGINT NOT NULL,
  media_purged_at BIGINT NULL,
  INDEX idx_sess_user (user_id),
  INDEX idx_sess_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tenant_settings (
  user_id VARCHAR(64) PRIMARY KEY,
  settings_json LONGTEXT NOT NULL,
  updated_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
