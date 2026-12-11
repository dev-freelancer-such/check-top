-- Phân quyền staff / super_admin + khoá đăng nhập + nhật ký quản trị.
-- Chỉ ADD COLUMN / CREATE TABLE (không tạo lại bảng users — DROP users trên D1 sẽ cascade dữ liệu).
ALTER TABLE "users" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "users" ADD COLUMN "disabled_at" DATETIME;
ALTER TABLE "users" ADD COLUMN "disabled_reason" TEXT;

-- Role cũ ("Owner"…) → staff
UPDATE "users" SET "role" = 'staff' WHERE "role" NOT IN ('staff', 'super_admin');
-- Đảm bảo có 1 super_admin nếu đã có user: nâng user tạo sớm nhất.
-- DB trống (production lần đầu) → dùng `yarn workspace @check-top/api admin:create <username> --remote`.
UPDATE "users" SET "role" = 'super_admin'
WHERE "id" = (SELECT "id" FROM "users" ORDER BY "created_at" ASC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "role" = 'super_admin');

CREATE TABLE "admin_audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actor_id" TEXT,
    "actor_username" TEXT NOT NULL,
    "target_user_id" TEXT,
    "target_username" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '{}',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "admin_audit_logs_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");
CREATE INDEX "admin_audit_logs_target_user_id_created_at_idx" ON "admin_audit_logs"("target_user_id", "created_at");
