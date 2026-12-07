CREATE TABLE IF NOT EXISTS channel_accounts (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK(platform IN ('telegram','messenger','zalo','discord','tiktok')),
  display_name TEXT NOT NULL,
  external_account_id TEXT,
  connection_status TEXT NOT NULL DEFAULT 'pending' CHECK(connection_status IN ('pending','connected','needs_review','disabled','error')),
  webhook_url TEXT,
  permissions_json TEXT NOT NULL DEFAULT '[]',
  last_event_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(owner_user_id,platform,external_account_id)
);
CREATE INDEX IF NOT EXISTS channel_accounts_owner_idx ON channel_accounts(owner_user_id,platform);
CREATE TABLE IF NOT EXISTS channel_conversations (
  id TEXT PRIMARY KEY,
  channel_account_id TEXT NOT NULL REFERENCES channel_accounts(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK(platform IN ('telegram','messenger','zalo','discord','tiktok')),
  external_conversation_id TEXT NOT NULL,
  external_customer_id TEXT NOT NULL,
  customer_display_name TEXT,
  status TEXT NOT NULL DEFAULT 'ai_active' CHECK(status IN ('ai_active','human_active','waiting','closed')),
  intent TEXT,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  last_message_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(channel_account_id,external_conversation_id)
);
CREATE INDEX IF NOT EXISTS channel_conversations_queue_idx ON channel_conversations(channel_account_id,status,last_message_at DESC);
CREATE TABLE IF NOT EXISTS channel_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES channel_conversations(id) ON DELETE CASCADE,
  external_message_id TEXT,
  direction TEXT NOT NULL CHECK(direction IN ('inbound','outbound','internal')),
  sender_type TEXT NOT NULL CHECK(sender_type IN ('customer','ai','agent','system')),
  content_type TEXT NOT NULL DEFAULT 'text',
  content TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'received' CHECK(delivery_status IN ('received','queued','sent','delivered','failed','read')),
  provider_payload_json TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(conversation_id,external_message_id)
);
CREATE INDEX IF NOT EXISTS channel_messages_conversation_idx ON channel_messages(conversation_id,created_at);
CREATE TABLE IF NOT EXISTS channel_agents (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'agent' CHECK(role IN ('owner','admin','agent','viewer')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS channel_handoffs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES channel_conversations(id) ON DELETE CASCADE,
  agent_id TEXT REFERENCES channel_agents(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','accepted','resolved','cancelled')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  resolved_at INTEGER
);
CREATE TABLE IF NOT EXISTS channel_knowledge (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS channel_knowledge_owner_idx ON channel_knowledge(owner_user_id,active);
CREATE TABLE IF NOT EXISTS channel_webhook_events (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL CHECK(platform IN ('telegram','messenger','zalo','discord','tiktok')),
  event_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK(processing_status IN ('received','processing','processed','ignored','failed')),
  received_at INTEGER NOT NULL DEFAULT (unixepoch()),
  processed_at INTEGER,
  UNIQUE(platform,event_key)
);
CREATE INDEX IF NOT EXISTS channel_events_status_idx ON channel_webhook_events(processing_status,received_at);
