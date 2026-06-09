CREATE TABLE `balance_transactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`chainId` varchar(32) NOT NULL,
	`symbol` varchar(16) NOT NULL,
	`amount` varchar(64) NOT NULL,
	`type` enum('credit','debit') NOT NULL,
	`note` text,
	`createdBy` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `balance_transactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wallet_balances` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`chainId` varchar(32) NOT NULL,
	`symbol` varchar(16) NOT NULL,
	`balance` varchar(64) NOT NULL DEFAULT '0',
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `wallet_balances_id` PRIMARY KEY(`id`)
);
