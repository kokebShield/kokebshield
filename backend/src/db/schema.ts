import type { ConsentScope, Language, ServiceNames } from '@safe-path/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const services = pgTable(
  'services',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    type: varchar('type', { length: 40 }).notNull(),
    names: jsonb('names').$type<ServiceNames>().notNull(),
    region: varchar('region', { length: 80 }).notNull(),
    zone: varchar('zone', { length: 80 }).notNull(),
    woreda: varchar('woreda', { length: 80 }).notNull(),
    landmark: varchar('landmark', { length: 160 }).notNull(),
    phone_public: varchar('phone_public', { length: 40 }).notNull(),
    hours: varchar('hours', { length: 120 }).notNull(),
    languages: jsonb('languages').$type<Language[]>().notNull(),
    female_staff: boolean('female_staff').notNull().default(false),
    accessibility: jsonb('accessibility').$type<string[]>().notNull().default([]),
    capacity_status: varchar('capacity_status', { length: 24 }).notNull(),
    source: varchar('source', { length: 120 }).notNull(),
    verified_by: varchar('verified_by', { length: 120 }),
    verified_at: timestamp('verified_at', { withTimezone: true }),
    synthetic: boolean('synthetic').notNull().default(true),
    content_ids: jsonb('content_ids').$type<string[]>().notNull().default([]),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('services_type_idx').on(table.type),
    index('services_region_idx').on(table.region),
    index('services_capacity_idx').on(table.capacity_status),
    check(
      'services_type_check',
      sql`${table.type} IN ('one_stop_centre', 'health_facility', 'shelter', 'specialised_police_unit', 'free_legal_aid', 'psychosocial', 'hotline', 'livelihood')`,
    ),
    check(
      'services_capacity_check',
      sql`${table.capacity_status} IN ('available', 'limited', 'full', 'paused')`,
    ),
  ],
);

export const staffUsers = pgTable(
  'staff_users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    service_id: varchar('service_id', { length: 64 })
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    role: varchar('role', { length: 32 }).notNull(),
    email: varchar('email', { length: 160 }).notNull(),
    password_hash: text('password_hash').notNull(),
    totp_secret_enc: text('totp_secret_enc').notNull(),
    active: boolean('active').notNull().default(true),
    failed_attempts: integer('failed_attempts').notNull().default(0),
    locked_until: timestamp('locked_until', { withTimezone: true }),
    mfa_failed_attempts: integer('mfa_failed_attempts').notNull().default(0),
    mfa_locked_until: timestamp('mfa_locked_until', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('staff_users_email_uidx').on(table.email),
    index('staff_users_service_idx').on(table.service_id),
    check(
      'staff_users_role_check',
      sql`${table.role} IN ('nurse', 'shelter_coordinator', 'legal_officer', 'counsellor', 'responder', 'admin')`,
    ),
    check('staff_users_failed_attempts_check', sql`${table.failed_attempts} >= 0`),
    check('staff_users_mfa_failed_attempts_check', sql`${table.mfa_failed_attempts} >= 0`),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    token_hash: varchar('token_hash', { length: 64 }).primaryKey(),
    staff_id: uuid('staff_id')
      .notNull()
      .references(() => staffUsers.id, { onDelete: 'cascade' }),
    mfa_verified: boolean('mfa_verified').notNull().default(false),
    last_active_at: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('sessions_staff_id_idx').on(table.staff_id),
    index('sessions_expires_at_idx').on(table.expires_at),
  ],
);

export const passports = pgTable(
  'passports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 6 }).notNull(),
    ciphertext: text('ciphertext'),
    iv: varchar('iv', { length: 32 }),
    scopes: jsonb('scopes').$type<ConsentScope[]>().notNull(),
    routing: varchar('routing', { length: 64 })
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 24 }).notNull(),
    code_word_hash: text('code_word_hash'),
    revoke_token_hash: varchar('revoke_token_hash', { length: 64 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('passports_code_uidx').on(table.code),
    index('passports_expires_at_idx').on(table.expires_at),
    index('passports_status_idx').on(table.status),
    index('passports_routing_idx').on(table.routing),
    check(
      'passports_status_check',
      sql`${table.status} IN ('issued', 'redeemed', 'accepted', 'referred', 'closed', 'expired', 'revoked')`,
    ),
    check('passports_code_len_check', sql`char_length(${table.code}) = 6`),
    check('passports_expiry_after_create_check', sql`${table.expires_at} > ${table.created_at}`),
  ],
);

// Records consent & access events only — zero personal data or payloads.
export const passportEvents = pgTable(
  'passport_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    passport_id: uuid('passport_id')
      .notNull()
      .references(() => passports.id, { onDelete: 'cascade' }),
    service_id: varchar('service_id', { length: 64 }).references(() => services.id, {
      onDelete: 'set null',
    }),
    event: varchar('event', { length: 32 }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('passport_events_passport_idx').on(table.passport_id),
    index('passport_events_at_idx').on(table.at),
    check(
      'passport_events_event_check',
      sql`${table.event} IN ('issued', 'status_checked', 'redeemed', 'status_updated', 'referred', 'revoked', 'expired')`,
    ),
  ],
);

export const referrals = pgTable(
  'referrals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    passport_id: uuid('passport_id')
      .notNull()
      .references(() => passports.id, { onDelete: 'cascade' }),
    from_service_id: varchar('from_service_id', { length: 64 })
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    to_service_id: varchar('to_service_id', { length: 64 })
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 24 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('referrals_passport_idx').on(table.passport_id),
    index('referrals_to_service_idx').on(table.to_service_id),
    check(
      'referrals_status_check',
      sql`${table.status} IN ('pending', 'accepted', 'declined', 'completed')`,
    ),
    check('referrals_diff_service_check', sql`${table.from_service_id} <> ${table.to_service_id}`),
  ],
);

// Event metadata only — zero payloads.
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actor_staff_id: uuid('actor_staff_id').references(() => staffUsers.id, {
      onDelete: 'set null',
    }),
    action: varchar('action', { length: 80 }).notNull(),
    object_type: varchar('object_type', { length: 64 }).notNull(),
    object_id: varchar('object_id', { length: 64 }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_log_at_idx').on(table.at),
    index('audit_log_actor_idx').on(table.actor_staff_id),
  ],
);

// Coarse region + kind only — zero personal data or payloads.
export const alerts = pgTable(
  'alerts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: varchar('kind', { length: 24 }).notNull(),
    region_coarse: varchar('region_coarse', { length: 64 }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('alerts_created_at_idx').on(table.created_at),
    check('alerts_kind_check', sql`${table.kind} IN ('duress', 'sos', 'checkin')`),
    check('alerts_status_check', sql`${table.status} IN ('open', 'acknowledged', 'resolved')`),
  ],
);

// Encrypted two-way passport messages — stores opaque ciphertext + 96-bit IV only; wiped on revoke/expiry.
export const passportMessages = pgTable(
  'passport_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    passport_id: uuid('passport_id')
      .notNull()
      .references(() => passports.id, { onDelete: 'cascade' }),
    sender: varchar('sender', { length: 16 }).notNull(),
    service_id: varchar('service_id', { length: 64 })
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    ciphertext: text('ciphertext').notNull(),
    iv: varchar('iv', { length: 32 }).notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('passport_messages_passport_idx').on(table.passport_id),
    index('passport_messages_created_at_idx').on(table.created_at),
    check('passport_messages_sender_check', sql`${table.sender} IN ('survivor', 'organization')`),
  ],
);

export const schema = {
  services,
  staffUsers,
  sessions,
  passports,
  passportEvents,
  passportMessages,
  referrals,
  auditLog,
  alerts,
};
