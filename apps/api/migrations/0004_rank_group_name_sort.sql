-- Sắp xếp group theo tên đúng thứ tự tiếng Việt ("Điện" trước "Khác").
-- ADD COLUMN thay vì để Prisma tạo lại bảng (DROP TABLE trên D1 sẽ cascade).
ALTER TABLE "rank_groups" ADD COLUMN "name_sort" TEXT NOT NULL DEFAULT '';
-- Dữ liệu cũ: tạm dùng name_key; lần sửa group kế tiếp API ghi lại đúng chuẩn.
UPDATE "rank_groups" SET "name_sort" = "name_key";
CREATE INDEX "rank_groups_user_id_name_sort_idx" ON "rank_groups"("user_id", "name_sort");
