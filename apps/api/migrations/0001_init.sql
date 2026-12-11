-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'Owner',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "last_login_at" DATETIME
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "is_persistent" BOOLEAN NOT NULL DEFAULT false,
    "user_agent" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" DATETIME NOT NULL,
    CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rank_groups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "domains" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "rank_groups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rank_runs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" DATETIME NOT NULL,
    "depth" INTEGER NOT NULL,
    "hl" TEXT NOT NULL,
    "gl" TEXT NOT NULL,
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "keywords" TEXT NOT NULL,
    "domains" TEXT NOT NULL,
    "keyword_count" INTEGER NOT NULL,
    "domain_count" INTEGER NOT NULL,
    "result_count" INTEGER NOT NULL,
    "ranked_pairs" INTEGER NOT NULL,
    "top10_pairs" INTEGER NOT NULL,
    "keywords_with_top10" INTEGER NOT NULL,
    "average_position" REAL,
    "site_health" TEXT NOT NULL DEFAULT '[]',
    CONSTRAINT "rank_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rank_run_chunks" (
    "run_id" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "data" TEXT NOT NULL,

    PRIMARY KEY ("run_id", "seq"),
    CONSTRAINT "rank_run_chunks_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "rank_runs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rank_run_domain_stats" (
    "run_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "checked_at" DATETIME NOT NULL,
    "checked_keywords" INTEGER NOT NULL,
    "ranked_keywords" INTEGER NOT NULL,
    "top3_keywords" INTEGER NOT NULL,
    "top10_keywords" INTEGER NOT NULL,
    "average_position" REAL,
    "best_position" INTEGER,
    "estimated_clicks" REAL NOT NULL,
    "site_status" TEXT,

    PRIMARY KEY ("run_id", "domain"),
    CONSTRAINT "rank_run_domain_stats_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "rank_runs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "rank_run_domain_stats_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "rank_groups_user_id_created_at_idx" ON "rank_groups"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "rank_groups_user_id_name_key_key" ON "rank_groups"("user_id", "name_key");

-- CreateIndex
CREATE INDEX "rank_runs_user_id_created_at_idx" ON "rank_runs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "rank_run_domain_stats_user_id_domain_checked_at_idx" ON "rank_run_domain_stats"("user_id", "domain", "checked_at");

