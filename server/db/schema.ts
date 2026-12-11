import {
  boolean, check, foreignKey, index, integer, jsonb, pgEnum, pgTable,
  primaryKey, text, timestamp, unique, uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const membershipRole = pgEnum('membership_role', ['store_owner', 'store_member'])
export const productStatus = pgEnum('product_status', ['active', 'archived'])
export const reelStatus = pgEnum('reel_status', ['draft', 'published', 'archived'])
export const shippingMode = pgEnum('shipping_mode', ['fixed', 'pickup', 'both'])
export const orderStatus = pgEnum('order_status', ['pending_payment', 'paid', 'processing', 'shipped', 'complete', 'cancelled', 'refunded', 'partially_refunded'])
export const paymentStatus = pgEnum('payment_status', ['pending', 'succeeded', 'failed', 'refunded', 'partially_refunded'])
export const subscriptionStatus = pgEnum('subscription_status', ['free', 'incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid'])

export const users = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sessions = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
}, (t) => [index('session_user_idx').on(t.userId)])

export const accounts = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('account_user_idx').on(t.userId)])

export const verifications = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (t) => [index('verification_identifier_idx').on(t.identifier)])

export const stores = pgTable('store', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  slug: varchar('slug', { length: 63 }).notNull().unique(),
  country: varchar('country', { length: 2 }).notNull().default('RO'),
  currency: varchar('currency', { length: 3 }).notNull().default('RON'),
  description: text('description').notNull().default(''),
  logoKey: text('logo_key'),
  suspendedAt: timestamp('suspended_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const memberships = pgTable('store_membership', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: membershipRole('role').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('membership_store_user_uq').on(t.storeId, t.userId), index('membership_user_idx').on(t.userId)])

export const platformAdmins = pgTable('platform_admin', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  invitedBy: text('invited_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const storefrontSettings = pgTable('storefront_settings', {
  storeId: uuid('store_id').primaryKey().references(() => stores.id, { onDelete: 'cascade' }),
  shippingMode: shippingMode('shipping_mode').notNull().default('fixed'),
  shippingFee: integer('shipping_fee').notNull().default(2500),
  accentColor: varchar('accent_color', { length: 7 }).notNull().default('#cf3b6b'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [check('storefront_shipping_fee_nonnegative', sql`${t.shippingFee} >= 0`)])

export const saasPlans = pgTable('saas_plan', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 40 }).notNull().unique(),
  name: varchar('name', { length: 80 }).notNull(),
  description: text('description').notNull().default(''),
  monthlyPrice: integer('monthly_price').notNull().default(0),
  currency: varchar('currency', { length: 3 }).notNull().default('RON'),
  stripePriceId: text('stripe_price_id'),
  maxProducts: integer('max_products').notNull(),
  maxReels: integer('max_reels').notNull(),
  isPublic: boolean('is_public').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [check('plan_prices_nonnegative', sql`${t.monthlyPrice} >= 0 AND ${t.maxProducts} > 0 AND ${t.maxReels} > 0`)])

export const subscriptions = pgTable('subscription', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().unique().references(() => stores.id, { onDelete: 'cascade' }),
  planId: uuid('plan_id').notNull().references(() => saasPlans.id, { onDelete: 'restrict' }),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  checkoutSessionId: text('checkout_session_id').unique(),
  status: subscriptionStatus('status').notNull().default('free'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('subscription_plan_idx').on(t.planId)])

export const paymentAccounts = pgTable('payment_account', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().unique().references(() => stores.id, { onDelete: 'cascade' }),
  stripeAccountId: text('stripe_account_id').notNull().unique(),
  chargesEnabled: boolean('charges_enabled').notNull().default(false),
  payoutsEnabled: boolean('payouts_enabled').notNull().default(false),
  detailsSubmitted: boolean('details_submitted').notNull().default(false),
  requirementsDue: jsonb('requirements_due').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const products = pgTable('product', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull().default(''),
  price: integer('price').notNull(),
  stock: integer('stock').notNull().default(0),
  status: productStatus('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('product_id_store_uq').on(t.id, t.storeId), index('product_store_status_idx').on(t.storeId, t.status), check('product_price_stock_nonnegative', sql`${t.price} >= 0 AND ${t.stock} >= 0`)])

export const productMedia = pgTable('product_media', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull(),
  objectKey: text('object_key').notNull().unique(),
  contentType: varchar('content_type', { length: 100 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [foreignKey({ columns: [t.productId, t.storeId], foreignColumns: [products.id, products.storeId], name: 'product_media_product_store_fk' }).onDelete('cascade'), index('product_media_product_idx').on(t.productId)])

export const reels = pgTable('reel', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull().default(''),
  ctaLabel: varchar('cta_label', { length: 48 }).notNull().default('Cumpără acum'),
  videoKey: text('video_key'),
  posterKey: text('poster_key'),
  status: reelStatus('status').notNull().default('draft'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('reel_id_store_uq').on(t.id, t.storeId), index('reel_store_status_idx').on(t.storeId, t.status)])

export const reelProducts = pgTable('reel_product', {
  storeId: uuid('store_id').notNull(),
  reelId: uuid('reel_id').notNull(),
  productId: uuid('product_id').notNull(),
  isPrimary: boolean('is_primary').notNull().default(true),
}, (t) => [primaryKey({ columns: [t.reelId, t.productId] }), foreignKey({ columns: [t.reelId, t.storeId], foreignColumns: [reels.id, reels.storeId], name: 'reel_product_reel_store_fk' }).onDelete('cascade'), foreignKey({ columns: [t.productId, t.storeId], foreignColumns: [products.id, products.storeId], name: 'reel_product_product_store_fk' }).onDelete('cascade'), index('reel_product_product_idx').on(t.productId)])

export const carts = pgTable('cart', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('cart_id_store_uq').on(t.id, t.storeId), index('cart_store_expiry_idx').on(t.storeId, t.expiresAt)])

export const cartItems = pgTable('cart_item', {
  id: uuid('id').defaultRandom().primaryKey(),
  cartId: uuid('cart_id').notNull(),
  storeId: uuid('store_id').notNull(),
  productId: uuid('product_id').notNull(),
  quantity: integer('quantity').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [foreignKey({ columns: [t.cartId, t.storeId], foreignColumns: [carts.id, carts.storeId], name: 'cart_item_cart_store_fk' }).onDelete('cascade'), foreignKey({ columns: [t.productId, t.storeId], foreignColumns: [products.id, products.storeId], name: 'cart_item_product_store_fk' }).onDelete('cascade'), unique('cart_item_product_uq').on(t.cartId, t.productId), check('cart_item_quantity_positive', sql`${t.quantity} > 0`)])

export const orders = pgTable('order', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  cartId: uuid('cart_id').notNull().references(() => carts.id, { onDelete: 'restrict' }),
  status: orderStatus('status').notNull().default('pending_payment'),
  buyerEmail: varchar('buyer_email', { length: 320 }).notNull(),
  buyerName: varchar('buyer_name', { length: 160 }).notNull(),
  shippingAddress: jsonb('shipping_address').$type<{ line1: string; line2?: string; city: string; postalCode: string; country: string } | null>(),
  deliveryMethod: shippingMode('delivery_method').notNull(),
  subtotal: integer('subtotal').notNull(),
  shippingFee: integer('shipping_fee').notNull(),
  total: integer('total').notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  stripeCheckoutSessionId: text('stripe_checkout_session_id').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('order_id_store_uq').on(t.id, t.storeId), index('order_store_created_idx').on(t.storeId, t.createdAt)])

export const orderItems = pgTable('order_item', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id').notNull(),
  storeId: uuid('store_id').notNull(),
  productId: uuid('product_id').notNull(),
  productTitle: varchar('product_title', { length: 160 }).notNull(),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
}, (t) => [foreignKey({ columns: [t.orderId, t.storeId], foreignColumns: [orders.id, orders.storeId], name: 'order_item_order_store_fk' }).onDelete('cascade'), foreignKey({ columns: [t.productId, t.storeId], foreignColumns: [products.id, products.storeId], name: 'order_item_product_store_fk' }).onDelete('restrict'), check('order_item_price_quantity_valid', sql`${t.unitPrice} >= 0 AND ${t.quantity} > 0`)])

export const paymentRecords = pgTable('payment_record', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  processor: varchar('processor', { length: 24 }).notNull(),
  externalId: text('external_id').notNull().unique(),
  amount: integer('amount').notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  status: paymentStatus('status').notNull(),
  failureReason: text('failure_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('payment_store_created_idx').on(t.storeId, t.createdAt)])

export const webhookEvents = pgTable('webhook_event', {
  processor: varchar('processor', { length: 24 }).notNull(),
  eventId: text('event_id').notNull(),
  eventType: varchar('event_type', { length: 120 }).notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.processor, t.eventId] })])

export const auditLogs = pgTable('audit_log', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetStoreId: uuid('target_store_id').references(() => stores.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 120 }).notNull(),
  details: jsonb('details').$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('audit_created_idx').on(t.createdAt), index('audit_target_store_idx').on(t.targetStoreId)])

export const reelEvents = pgTable('reel_event', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull(),
  reelId: uuid('reel_id').notNull(),
  type: varchar('type', { length: 8 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [foreignKey({ columns: [t.reelId, t.storeId], foreignColumns: [reels.id, reels.storeId], name: 'reel_event_reel_store_fk' }).onDelete('cascade'), index('reel_event_store_created_idx').on(t.storeId, t.createdAt), check('reel_event_type_valid', sql`${t.type} IN ('view', 'click')`)])

export const notificationJobs = pgTable('notification_job', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 32 }).notNull(),
  status: varchar('status', { length: 16 }).notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique('notification_order_kind_uq').on(t.orderId, t.kind), index('notification_status_idx').on(t.status)])
