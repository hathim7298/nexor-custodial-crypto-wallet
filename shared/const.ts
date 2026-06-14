export const COOKIE_NAME = "app_session_id";
/**
 * Stable application identifier embedded in every session JWT and verified on
 * each request. Kept as an internal constant so sessions stay bound to this app
 * with no external auth dependency.
 */
export const APP_ID = "nexor-wallet";
export const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;

/** TTL for password-based, DB-backed sessions (rows in the `sessions` table). */
export const PASSWORD_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Sliding-expiry threshold. When the remaining lifetime of a DB-backed session
 * drops below this fraction of its full TTL, the session is renewed on the next
 * authenticated request (expiry extended in the DB and reflected in the cookie).
 */
export const SESSION_RENEWAL_THRESHOLD_RATIO = 0.2;
export const UNAUTHED_ERR_MSG = 'Please login (10001)';
export const NOT_ADMIN_ERR_MSG = 'You do not have required permission (10002)';
