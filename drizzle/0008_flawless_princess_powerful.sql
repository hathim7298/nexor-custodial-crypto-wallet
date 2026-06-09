CREATE TABLE `signup_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` varchar(128) NOT NULL,
	`inviteCode` varchar(64) NOT NULL,
	`email` varchar(320) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`totpSecret` varchar(255) NOT NULL,
	`backupCodes` text NOT NULL,
	`expiresAt` datetime NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `signup_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `signup_sessions_sessionId_unique` UNIQUE(`sessionId`)
);
