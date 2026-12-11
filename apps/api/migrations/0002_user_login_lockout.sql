-- Viết tay thay cho bản Prisma sinh ra (DROP + tạo lại bảng users): trên D1 khoá ngoại
-- luôn bật, DROP TABLE users sẽ xoá dây chuyền sessions / rank_groups / rank_runs.
-- ADD COLUMN giữ nguyên dữ liệu.
ALTER TABLE "users" ADD COLUMN "failed_login_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "locked_until" DATETIME;
