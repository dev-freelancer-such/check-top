# Check Top — monorepo

```
check-top/
├── apps/
│   ├── web/        FE — React 19 + Vite + Tailwind  (http://localhost:5173)
│   └── api/        BE — Express 5 + Prisma 7 chạy trên Cloudflare Workers, DB Cloudflare D1
│                   (local: http://localhost:3100/api, D1 giả lập bằng SQLite trong apps/api/.wrangler)
├── packages/
│   └── shared/     Zod schema + type dùng chung (validate form ở web = validate request ở api)
├── extension/      Chrome extension chạy việc search Google (Load unpacked thư mục này)
└── package.json    Yarn 4 workspaces + script chạy chung
```

Production: **1 Worker** phục vụ cả FE (static assets từ `apps/web/dist`) và API (`/api/*`)
→ cùng domain, không cần CORS.

## Cài lần đầu (local)

```bash
yarn install               # cài cho cả 2 app (tự chạy prisma generate)
cp apps/api/.dev.vars.example apps/api/.dev.vars   # rồi điền JWT_SECRET (chuỗi ngẫu nhiên ≥ 32 ký tự)
yarn db:migrate:local      # tạo bảng trong D1 local
```

Không cần cài database server: D1 local nằm trong `apps/api/.wrangler/`.

## Chạy local

| Lệnh            | Chạy gì                    | FE lấy dữ liệu ở đâu                    |
| --------------- | -------------------------- | --------------------------------------- |
| `yarn dev`      | **API + Web cùng lúc**     | API thật qua Vite proxy `/api → :3100`  |
| `yarn dev:web`  | chỉ Web                    | mock localStorage (không cần API)       |
| `yarn dev:api`  | chỉ API (`wrangler dev`)   | —                                       |

Ctrl+C trong terminal `yarn dev` sẽ tắt cả 2.

Chạy riêng từng app nhưng vẫn nối nhau (2 terminal):

```bash
yarn dev:api
yarn workspace @check-top/web dev:fullstack   # Web dùng API thật
```

## Deploy lên Cloudflare (lần đầu)

```bash
cd apps/api
yarn wrangler login                       # đăng nhập tài khoản Cloudflare
yarn wrangler d1 create check-top-db      # tạo DB → copy database_id vào wrangler.jsonc
yarn wrangler secret put JWT_SECRET       # khoá ký JWT (chuỗi ngẫu nhiên ≥ 32 ký tự, khác local)
cd ../..
yarn db:migrate:remote                    # tạo bảng trên D1 cloud
yarn build && yarn deploy                 # build web + deploy Worker
```

Các lần sau chỉ cần `yarn build && yarn deploy` (và `yarn db:migrate:remote` nếu có migration mới).

### Workers Builds (auto deploy khi push/merge `main`)

Trong Cloudflare → Worker `check-site-top` → **Settings → Builds**, đặt:

| Setting | Giá trị |
|---|---|
| Git branch | `main` |
| Root directory | `/` (để trống / repo root) |
| Build command | `yarn build` |
| Deploy command | `yarn deploy` (**không** dùng `npx wrangler deploy`) |

`yarn build` build FE + bundle Worker; `yarn deploy` chạy `wrangler deploy` trong `apps/api`.  
Dùng `npx wrangler deploy` ở root monorepo sẽ lỗi vì không thấy `wrangler.jsonc` của API.

Sau khi có domain thật (vd. `https://check-top.<account>.workers.dev`), thêm domain đó vào
`content_scripts.matches` trong `extension/manifest.json` rồi reload extension — extension hiện
chỉ gắn vào `localhost`.

## Cấu trúc API (`apps/api/src`)

```
app.ts                    middleware chung → /api → 404 → xử lý lỗi
worker.ts                 entry Cloudflare Worker (+ cron dọn phiên hết hạn)
routes/index.ts           bản đồ route: /health /auth /rank-groups /rank-runs /analytics
middlewares/
  auth.middleware.ts      requireAuth, getAuthUser
  validate.middleware.ts  validate({ params, query, body }), getValidated
  error.middleware.ts     404 + lỗi chung (HttpError, Prisma P2002→409, P2025→404)
lib/                      prisma, http-error, password, session-token, json-list, ...
modules/<tên>/
  <tên>.router.ts         chỉ khai báo route + middleware (auth, validate)
  <tên>.validation.ts     schema Zod cho từng route (lấy từ @check-top/shared)
  <tên>.controller.ts     đọc request đã validate → gọi service → trả response
  <tên>.service.ts        nghiệp vụ + truy vấn DB (Prisma), không biết tới Express
  <tên>.mapper.ts         (nếu cần) dòng DB ↔ shape API
```

Thêm 1 route mới: schema ở `packages/shared` → rule ở `<tên>.validation.ts` → hàm ở service →
handler ở controller → 1 dòng trong router.

## Validate dữ liệu (Zod dùng chung)

Schema + type nằm ở `packages/shared/src` (`@check-top/shared`), import ở cả 2 app:

- **Web**: form đăng nhập / đăng ký dùng `zodResolver(loginSchema | registerSchema)`, dialog group dùng
  `rankGroupDraftSchema`, response API được parse bằng `rankGroupSchema`, `rankRunSummarySchema`, ...
- **API**: `parseInput(schema, req.body)` với đúng các schema đó → sai thì trả 400, `message` = câu lỗi
  giống hệt câu hiện ở form.

Đổi luật (vd. độ dài mật khẩu) → sửa 1 chỗ trong `packages/shared/src`.

## Đổi schema DB

```bash
# 1. sửa apps/api/prisma/schema.prisma
yarn db:migration:new ten_thay_doi   # sinh apps/api/migrations/000N_ten_thay_doi.sql
yarn db:migrate:local                # apply local
yarn db:migrate:remote               # apply cloud (trước khi deploy code mới)
```

⚠ Prisma đổi cột trên SQLite bằng cách DROP + tạo lại bảng. Trên D1 khoá ngoại luôn bật nên
DROP bảng cha (vd. `users`) sẽ **xoá dây chuyền dữ liệu bảng con**. Script sẽ cảnh báo khi gặp
`DROP TABLE` — sửa tay thành `ALTER TABLE ... ADD COLUMN` (xem `migrations/0002_*.sql`).

Lưu ý D1 là SQLite: không có kiểu mảng (lưu JSON text), không có transaction nhiều bước,
tối đa 100 tham số/câu lệnh — kết quả check được lưu dạng JSON chia khúc (`rank_run_chunks`).

## Lệnh khác

```bash
yarn build        # build web + bundle thử Worker (không deploy)
yarn lint
yarn typecheck
yarn workspace @check-top/api wrangler d1 execute DB --local --command "SELECT * FROM rank_groups"
yarn workspace @check-top/api wrangler tail    # xem log Worker production
```

## API

Mọi route có prefix `/api`.

**Xác thực bằng JWT** (cả 2 token nằm trong cookie httpOnly, JS phía web không đọc được):

| Cookie | Nội dung | Sống | Gửi tới |
| ------ | -------- | ---- | ------- |
| `ct_access` | JWT HS256 (`sub` = user id, `sid` = session id) | 10 phút | mọi `/api/*` |
| `ct_refresh` | chuỗi ngẫu nhiên, DB chỉ lưu SHA-256 | 30 ngày nếu "ghi nhớ" (gia hạn khi dùng), không thì 1 ngày | chỉ `/api/auth/*` |

- Mỗi request: kiểm tra chữ ký + hạn JWT, rồi kiểm tra phiên (`sid`) còn trong DB (1 truy vấn
  theo khoá chính). Access hết hạn → 401 `{ code: "TOKEN_EXPIRED" }` → web gọi
  `POST /auth/refresh` rồi gửi lại request.
- Refresh token **đổi mới mỗi lần dùng**. Token cũ bị dùng lại sau 60 giây ân hạn (2 tab
  refresh cùng lúc) = bị lộ → huỷ cả phiên, trả `REFRESH_INVALID`.
- **Thu hồi tức thì**: đăng xuất, đăng xuất mọi thiết bị, đổi mật khẩu (thiết bị khác), xoá
  tài khoản, refresh token bị dùng lại → xoá phiên → JWT của phiên đó bị chặn ngay ở request kế
  tiếp (401 `SESSION_REVOKED`), không phải đợi hết 10 phút.
- Tên / role của user luôn đọc mới từ DB, không dùng bản cũ trong JWT.
- Script / tool có thể gửi `Authorization: Bearer <access token>`.

**Mọi route trừ `/health` và `/auth/*` đều cần
đăng nhập và chỉ đọc/ghi dữ liệu của chính user đó** (id của user khác → 404).

| Method | Path                         | Mô tả                                              |
| ------ | ---------------------------- | -------------------------------------------------- |
| GET    | `/health`                    | kiểm tra API + DB                                  |
| POST   | `/auth/login`                | `{ username, password, isRememberDevice }`         |
| POST   | `/auth/refresh`              | đổi refresh token lấy access token mới             |
| POST   | `/auth/logout`               | xoá phiên                                          |
| GET    | `/auth/me`                   | user đang đăng nhập                                |
| PATCH  | `/auth/me`                   | đổi tên hiển thị `{ fullName }`                    |
| POST   | `/auth/change-password`      | `{ currentPassword, newPassword }`, đăng xuất thiết bị khác |
| POST   | `/auth/logout-all`           | đăng xuất mọi thiết bị                             |
| DELETE | `/auth/me`                   | xoá tài khoản + toàn bộ dữ liệu `{ password }`     |
| GET    | `/rank-runs`                 | lịch sử lượt check (mới nhất trước)                |
| GET    | `/rank-runs/:id`             | chi tiết 1 lượt + kết quả + tình trạng site        |
| POST   | `/rank-runs`                 | lưu 1 lượt check                                   |
| DELETE | `/rank-runs/:id`             | xoá 1 lượt                                         |
| GET    | `/rank-groups`               | danh sách group domain + keyword                   |
| POST   | `/rank-groups`               | tạo group (409 nếu trùng tên trong cùng user)      |
| PUT    | `/rank-groups/:id`           | sửa tên / domain / keyword                         |
| DELETE | `/rank-groups/:id`           | xoá group                                          |
| GET    | `/analytics/overview`        | tổng quan tài khoản                                |
| GET    | `/analytics/domains`         | mỗi domain: lượt mới nhất + thay đổi so lượt trước |
| GET    | `/analytics/domains/:domain` | xu hướng 1 domain qua các lượt                     |
| GET    | `/admin/users`               | **super admin** — danh sách user (lọc, tìm, phân trang) |
| POST   | `/admin/users`               | **super admin** — tạo tài khoản                    |
| PATCH  | `/admin/users/:id`           | **super admin** — đổi tên / quyền, khoá / mở khoá  |
| POST   | `/admin/users/:id/revoke-sessions` | **super admin** — đăng xuất user khỏi mọi thiết bị |
| DELETE | `/admin/users/:id`           | **super admin** — xoá user + toàn bộ dữ liệu       |
| GET    | `/admin/audit-logs`          | **super admin** — nhật ký thao tác quản trị        |

**Phân quyền:** không có đăng ký công khai — tài khoản do super admin tạo. Route `/admin/*`
qua `requireSuperAdmin` (role khác → 403 `FORBIDDEN`); web chỉ ẩn menu / route theo `role`
trong `/auth/me`. Tài khoản bị khoá không đăng nhập / refresh được (`ACCOUNT_DISABLED`).
Super admin đầu tiên khi DB trống:
`ADMIN_PASSWORD='…' yarn workspace @check-top/api admin:create <username> --remote`.

### Bảng dữ liệu (`apps/api/prisma/schema.prisma`)

| Bảng                    | Nội dung                                                          |
| ----------------------- | ----------------------------------------------------------------- |
| `users`                 | tài khoản (mật khẩu băm PBKDF2-SHA256, khoá 15' sau 5 lần sai)    |
| `sessions`              | phiên đăng nhập / thiết bị: refresh token (SHA-256), rotation     |
| `rank_groups`           | group domain + keyword của từng user                              |
| `rank_runs`             | lượt check + số liệu tóm tắt + tình trạng site                    |
| `rank_run_chunks`       | kết quả chi tiết (JSON nén, chia khúc)                            |
| `rank_run_domain_stats` | số liệu từng domain mỗi lượt — dùng cho phân tích xu hướng        |

Cấu hình API nằm ở `apps/api/wrangler.jsonc`: binding D1 `DB`, biến `CORS_ORIGIN` (chỉ cần khi FE ở domain khác gọi thẳng API).
