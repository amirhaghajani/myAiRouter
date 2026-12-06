import { boolean, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  creditBalance: numeric("credit_balance", { precision: 14, scale: 6 })
    .notNull()
    .default("0"),
  isAdmin: boolean("is_admin").notNull().default(false),
  status: text("status").notNull().default("active"),
  emailVerified: boolean("email_verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  name: text("name").notNull().default(""),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providers = pgTable("providers", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  baseUrl: text("base_url").notNull(),
  apiKeyEnc: text("api_key_enc").notNull(),
  budgetRemaining: numeric("budget_remaining", { precision: 16, scale: 6 })
    .notNull()
    .default("0"),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providerModels = pgTable(
  "provider_models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    upstreamModelId: text("upstream_model_id").notNull(),
    clientModelName: text("client_model_name").notNull().default(""),
    costIn: numeric("cost_in", { precision: 16, scale: 6 }).notNull().default("0"),
    costCache: numeric("cost_cache", { precision: 16, scale: 6 }).notNull().default("0"),
    costOut: numeric("cost_out", { precision: 16, scale: 6 }).notNull().default("0"),
    priority: integer("priority").notNull().default(100),
    supportsText: boolean("supports_text").notNull().default(true),
    supportsImage: boolean("supports_image").notNull().default(false),
    enabled: boolean("enabled").notNull().default(true),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    providerModelUnique: uniqueIndex("provider_model_unique").on(
      table.providerId,
      table.upstreamModelId,
    ),
  }),
);

export type User = typeof users.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
export type Provider = typeof providers.$inferSelect;
export type ProviderModel = typeof providerModels.$inferSelect;

export const emailCodes = pgTable("email_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  consumed: boolean("consumed").notNull().default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type EmailCode = typeof emailCodes.$inferSelect;

export const providerModelCostHistory = pgTable("provider_model_cost_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  providerModelId: uuid("provider_model_id")
    .notNull()
    .references(() => providerModels.id, { onDelete: "cascade" }),
  costIn: numeric("cost_in", { precision: 16, scale: 6 }).notNull(),
  costCache: numeric("cost_cache", { precision: 16, scale: 6 }).notNull(),
  costOut: numeric("cost_out", { precision: 16, scale: 6 }).notNull(),
  effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ProviderModelCostHistory = typeof providerModelCostHistory.$inferSelect;

export const clientModels = pgTable("client_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  supportsText: boolean("supports_text").notNull().default(true),
  supportsImageInput: boolean("supports_image_input").notNull().default(false),
  supportsImageGeneration: boolean("supports_image_generation").notNull().default(false),
  supportsImage: boolean("supports_image").notNull().default(false),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ClientModelRow = typeof clientModels.$inferSelect;

export const pricingSettings = pgTable("pricing_settings", {
  id: integer("id").primaryKey(),
  profitPercent: numeric("profit_percent", { precision: 8, scale: 4 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profitHistory = pgTable("profit_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  profitPercent: numeric("profit_percent", { precision: 8, scale: 4 }).notNull(),
  effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PricingSettings = typeof pricingSettings.$inferSelect;
export type ProfitHistory = typeof profitHistory.$inferSelect;

export const publicModels = pgTable("public_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providerModelMap = pgTable(
  "provider_model_map",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    providerModelId: uuid("provider_model_id")
      .notNull()
      .references(() => providerModels.id, { onDelete: "cascade" }),
    publicModelId: uuid("public_model_id")
      .notNull()
      .references(() => publicModels.id, { onDelete: "cascade" }),
  },
  (table) => ({
    mapUnique: uniqueIndex("provider_model_map_unique").on(
      table.providerModelId,
      table.publicModelId,
    ),
  }),
);

export type PublicModel = typeof publicModels.$inferSelect;
export type ProviderModelMap = typeof providerModelMap.$inferSelect;

export const creditTransactions = pgTable("credit_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  amount: numeric("amount", { precision: 16, scale: 6 }).notNull(),
  balanceAfter: numeric("balance_after", { precision: 16, scale: 6 }).notNull(),
  requestId: uuid("request_id"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providerTransactions = pgTable("provider_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  providerId: uuid("provider_id")
    .notNull()
    .references(() => providers.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  amount: numeric("amount", { precision: 16, scale: 6 }).notNull(),
  balanceAfter: numeric("balance_after", { precision: 16, scale: 6 }).notNull(),
  requestId: uuid("request_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type ProviderTransaction = typeof providerTransactions.$inferSelect;

export const requests = pgTable(
  "requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id, { onDelete: "set null" }),
    idempotencyKey: text("idempotency_key"),
    fingerprint: text("fingerprint"),
    surface: text("surface").notNull(),
    stream: boolean("stream").notNull().default(false),
    clientModelName: text("client_model_name").notNull(),
    providerModelId: uuid("provider_model_id").references(() => providerModels.id, {
      onDelete: "set null",
    }),
    providerId: uuid("provider_id").references(() => providers.id, { onDelete: "set null" }),
    status: text("status").notNull(),
    estimateSell: numeric("estimate_sell", { precision: 16, scale: 6 }).notNull().default("0"),
    estimateCost: numeric("estimate_cost", { precision: 16, scale: 6 }).notNull().default("0"),
    actualSell: numeric("actual_sell", { precision: 16, scale: 6 }).notNull().default("0"),
    actualCost: numeric("actual_cost", { precision: 16, scale: 6 }).notNull().default("0"),
    profitPercent: numeric("profit_percent", { precision: 8, scale: 4 }).notNull().default("0"),
    userCostIn: numeric("user_cost_in", { precision: 16, scale: 6 }).notNull().default("0"),
    userCostCache: numeric("user_cost_cache", { precision: 16, scale: 6 }).notNull().default("0"),
    userCostOut: numeric("user_cost_out", { precision: 16, scale: 6 }).notNull().default("0"),
    providerCostIn: numeric("provider_cost_in", { precision: 16, scale: 6 })
      .notNull()
      .default("0"),
    providerCostCache: numeric("provider_cost_cache", { precision: 16, scale: 6 })
      .notNull()
      .default("0"),
    providerCostOut: numeric("provider_cost_out", { precision: 16, scale: 6 })
      .notNull()
      .default("0"),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    cachedTokens: integer("cached_tokens").notNull().default(0),
    responseText: text("response_text"),
    error: text("error"),
    imageUrl: text("image_url"),
    citations: text("citations"),
    providerSentAt: timestamp("provider_sent_at", { withTimezone: true }),
    providerReceivedAt: timestamp("provider_received_at", { withTimezone: true }),
    userSentAt: timestamp("user_sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => ({
    idempotencyUnique: uniqueIndex("requests_idempotency_unique").on(
      table.userId,
      table.idempotencyKey,
    ),
  }),
);

export type RequestRow = typeof requests.$inferSelect;

export const conversations = pgTable("conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  clientModelName: text("client_model_name").notNull(),
  title: text("title").notNull().default("گفتگوی جدید"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  requestId: uuid("request_id").references(() => requests.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;

export const chatFiles = pgTable("chat_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  path: text("path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messageFiles = pgTable("message_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  messageId: uuid("message_id")
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  fileId: uuid("file_id")
    .notNull()
    .references(() => chatFiles.id, { onDelete: "cascade" }),
});

export type ChatFile = typeof chatFiles.$inferSelect;

export const currencies = pgTable("currencies", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  rate: numeric("rate", { precision: 20, scale: 6 }).notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  bankName: text("bank_name").notNull(),
  accountName: text("account_name").notNull(),
  accountNumber: text("account_number").notNull(),
  iban: text("iban"),
  swift: text("swift"),
  currency: text("currency").notNull().default("USD"),
  currencyId: uuid("currency_id").references(() => currencies.id, { onDelete: "set null" }),
  paymentMethod: text("payment_method").notNull().default("کارت به کارت"),
  description: text("description"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentRequests = pgTable("payment_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amount: numeric("amount", { precision: 16, scale: 6 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  bankAccountId: uuid("bank_account_id").references(() => bankAccounts.id, {
    onDelete: "set null",
  }),
  referenceCode: text("reference_code").notNull().unique(),
  status: text("status").notNull().default("pending"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  creditedAmount: numeric("credited_amount", { precision: 16, scale: 6 }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export type BankAccount = typeof bankAccounts.$inferSelect;
export type PaymentRequest = typeof paymentRequests.$inferSelect;