-- AgentOS Builder Database Schema
-- This file is used by Docker Compose to initialize the database

-- Projects table
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    sandbox_id VARCHAR(255),
    sandbox_status VARCHAR(50) DEFAULT 'inactive',
    files_snapshot JSONB,
    llm_provider VARCHAR(50) DEFAULT 'anthropic',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    tool_calls JSONB,
    mode VARCHAR(20) DEFAULT 'edit',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Uploads table
CREATE TABLE IF NOT EXISTS uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(50),
    storage_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_chat_messages_project ON chat_messages(project_id);
CREATE INDEX IF NOT EXISTS idx_uploads_project ON uploads(project_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects(updated_at DESC);

-- Grant permissions (for safety)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO agentos;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO agentos;
