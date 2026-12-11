-- Cột tìm kiếm cho group (tên + domain + keyword, chữ thường kiểu tiếng Việt).
-- ADD COLUMN thay vì để Prisma tạo lại bảng (DROP TABLE trên D1 sẽ cascade).
ALTER TABLE "rank_groups" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '';
-- Dữ liệu cũ: tạm điền bằng tên + JSON domain/keyword (lower() chỉ đổi chữ ASCII);
-- lần sửa group kế tiếp API sẽ ghi lại đúng chuẩn.
UPDATE "rank_groups" SET "search_text" = lower("name" || char(10) || "domains" || char(10) || "keywords");
