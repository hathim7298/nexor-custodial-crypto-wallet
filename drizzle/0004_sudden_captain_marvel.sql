CREATE TABLE `kyc_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`fullName` varchar(255) NOT NULL,
	`dateOfBirth` varchar(10) NOT NULL,
	`country` varchar(100) NOT NULL,
	`address` text,
	`phone` varchar(32),
	`idType` enum('passport','drivers_license','national_id') NOT NULL,
	`idNumber` varchar(64) NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`rejectionReason` text,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	`reviewedBy` varchar(64),
	CONSTRAINT `kyc_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trades` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`side` enum('buy','sell') NOT NULL,
	`baseCoin` varchar(16) NOT NULL,
	`quoteCoin` varchar(16) NOT NULL,
	`amount` varchar(64) NOT NULL,
	`price` varchar(64) NOT NULL,
	`total` varchar(64) NOT NULL,
	`status` enum('completed','failed') NOT NULL DEFAULT 'completed',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trades_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `kycStatus` enum('none','pending','approved','rejected') DEFAULT 'none' NOT NULL;