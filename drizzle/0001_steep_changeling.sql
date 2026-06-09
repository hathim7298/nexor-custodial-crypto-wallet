CREATE TABLE `invite_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`usesLeft` int NOT NULL DEFAULT 1,
	`expiresAt` datetime,
	`label` varchar(255),
	`isUsed` boolean NOT NULL DEFAULT false,
	`usedBy` varchar(64),
	`usedAt` datetime,
	`createdBy` varchar(64),
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invite_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `invite_codes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `taxStatus` enum('pending','submitted','settled') DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `taxAmount` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `taxCustodialAddress` varchar(128);--> statement-breakpoint
ALTER TABLE `users` ADD `taxHash` varchar(128);--> statement-breakpoint
ALTER TABLE `users` ADD `complianceStatus` enum('cleared','blocked') DEFAULT 'cleared' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `inviteCode` varchar(64);