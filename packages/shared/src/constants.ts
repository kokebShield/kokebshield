export const API_BASE_PATH = '/api/v1' as const;

export const PASSPORT_CODE_LENGTH = 6;
// Unambiguous alphabet: excludes 0, O, 1, I, L.
export const PASSPORT_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const PASSPORT_TTL_HOURS = 24;
export const PASSPORT_MAX_CIPHERTEXT_BYTES = 32_768;
export const PASSPORT_MAX_CIPHERTEXT_CHARS = 44_000;
export const PASSPORT_IV_LENGTH_BYTES = 12;
export const PASSPORT_REVOKE_TOKEN_MIN_LENGTH = 32;

export const K_ANON_MIN = 5;
export const MAX_LOG_RETENTION_DAYS = 7;

export const AI_CONFIDENCE_PROCEED_THRESHOLD = 0.75;
export const AI_CONFIDENCE_CONFIRM_THRESHOLD = 0.5;

export const STAFF_CSRF_HEADER = 'x-safepath-csrf' as const;
export const STAFF_SESSION_COOKIE_NAME = 'sp_staff_session' as const;

export const API_ROUTES = {
  // Public
  HEALTH: '/health',
  SERVICES: '/services',
  SERVICE_BY_ID: '/services/:id',
  PASSPORTS: '/passports',
  PASSPORT_STATUS: '/passports/status',
  PASSPORT_MESSAGES: '/passports/messages',
  PASSPORT_MESSAGES_LIST: '/passports/messages/list',
  PASSPORT_BY_ID: '/passports/:id',
  AI_CLASSIFY: '/ai/classify',
  RECEIPTS_SIGN: '/receipts/sign',
  RECEIPTS_PUBLIC_KEY: '/receipts/public-key',
  USSD: '/ussd',
  SMS_INBOUND: '/sms/inbound',
  ALERTS: '/alerts',

  // Staff (auth + role)
  AUTH_REGISTER_ORG: '/auth/register-organization',
  AUTH_LOGIN: '/auth/login',
  AUTH_MFA: '/auth/mfa',
  AUTH_LOGOUT: '/auth/logout',
  AUTH_ME: '/auth/me',
  STAFF_PASSPORT_REDEEM: '/staff/passports/redeem',
  STAFF_INTAKE: '/staff/intake',
  STAFF_PASSPORT_STATUS: '/staff/passports/:id/status',
  STAFF_PASSPORT_MESSAGES: '/staff/passports/:id/messages',
  STAFF_REFERRALS: '/staff/referrals',
  STAFF_REFERRAL_STATUS: '/staff/referrals/:id',
  STAFF_SERVICE_CAPACITY: '/staff/service/capacity',
  STAFF_GAPS: '/staff/gaps',
  STAFF_AUDIT: '/staff/audit',
  STAFF_ALERTS: '/staff/alerts',
  STAFF_ALERT_STATUS: '/staff/alerts/:id',
  STAFF_ADMIN_USERS: '/staff/admin/users',
  STAFF_ADMIN_USER_BY_ID: '/staff/admin/users/:id',
  STAFF_ADMIN_SERVICES: '/staff/admin/services',
  STAFF_ADMIN_SERVICE_BY_ID: '/staff/admin/services/:id',
  STAFF_STREAM: '/staff/stream',
} as const;
