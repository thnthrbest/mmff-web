-- CreateTable
CREATE TABLE `User` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `teacher_code` VARCHAR(20) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `classroom` VARCHAR(10) NOT NULL,
    `password_hash` VARCHAR(100) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_teacher_code_key`(`teacher_code`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Child` (
    `child_id` INTEGER NOT NULL AUTO_INCREMENT,
    `child_name` VARCHAR(50) NOT NULL,
    `child_nickname` VARCHAR(10) NOT NULL,
    `child_weight` DOUBLE NOT NULL,
    `child_height` DOUBLE NOT NULL,
    `child_age` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `deleted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Child_user_id_idx`(`user_id`),
    PRIMARY KEY (`child_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Game` (
    `game_id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(20) NOT NULL,
    `game_name` VARCHAR(50) NOT NULL,
    `game_description` TEXT NOT NULL,
    `part1` INTEGER NOT NULL,
    `part2` INTEGER NOT NULL,
    `part3` INTEGER NOT NULL,
    `part4` INTEGER NOT NULL,
    `part5` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Game_slug_key`(`slug`),
    PRIMARY KEY (`game_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Play` (
    `play_id` INTEGER NOT NULL AUTO_INCREMENT,
    `child_id` INTEGER NOT NULL,
    `game_id` INTEGER NOT NULL,
    `play_date` DATE NOT NULL,
    `score` INTEGER NOT NULL DEFAULT 0,
    `time_spent` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Play_child_id_play_date_idx`(`child_id`, `play_date`),
    PRIMARY KEY (`play_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `QuizQuestion` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `text` VARCHAR(200) NOT NULL,
    `answer` BOOLEAN NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Child` ADD CONSTRAINT `Child_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Play` ADD CONSTRAINT `Play_child_id_fkey` FOREIGN KEY (`child_id`) REFERENCES `Child`(`child_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Play` ADD CONSTRAINT `Play_game_id_fkey` FOREIGN KEY (`game_id`) REFERENCES `Game`(`game_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
