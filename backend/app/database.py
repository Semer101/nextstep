"""SQLite database connection and schema initialization."""

from contextlib import contextmanager
import sqlite3
from typing import Iterator


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS founders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_name TEXT NOT NULL,
    business_description TEXT NOT NULL,
    business_stage TEXT NOT NULL,
    main_goal TEXT NOT NULL,
    available_minutes_per_day INTEGER NOT NULL CHECK (available_minutes_per_day > 0),
    created_at TEXT NOT NULL
);

-- Additive authentication migration. No automatic ownership for legacy profiles.
CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ownership (
    founder_id INTEGER PRIMARY KEY REFERENCES founders(id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts(id),
    is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1))
);
CREATE INDEX IF NOT EXISTS owner_lookup ON ownership(account_id);
CREATE UNIQUE INDEX IF NOT EXISTS one_demo ON ownership(account_id) WHERE is_demo=1;
CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_attempts (
    bucket TEXT NOT NULL,
    attempted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_lookup ON auth_attempts(bucket);

CREATE TABLE IF NOT EXISTS market_requests (
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    requested_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS telegram_tokens (
    founder_id INTEGER PRIMARY KEY REFERENCES ownership(founder_id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_links (
    founder_id INTEGER PRIMARY KEY REFERENCES ownership(founder_id) ON DELETE CASCADE,
    chat_id INTEGER NOT NULL UNIQUE,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    daily TEXT,
    reminder TEXT
);
CREATE TABLE IF NOT EXISTS telegram_updates (
    update_id INTEGER PRIMARY KEY,
    received_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_deliveries (
    founder_id INTEGER NOT NULL REFERENCES ownership(founder_id) ON DELETE CASCADE,
    local_day TEXT NOT NULL,
    kind TEXT NOT NULL,
    state TEXT NOT NULL,
    PRIMARY KEY(founder_id, local_day, kind)
);

CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    deadline TEXT,
    estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0),
    importance TEXT NOT NULL CHECK (importance IN ('low', 'medium', 'high', 'critical')),
    urgency TEXT NOT NULL CHECK (urgency IN ('low', 'medium', 'high', 'critical')),
    dependencies TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'completed', 'blocked')),
    is_delayed INTEGER NOT NULL DEFAULT 0 CHECK (is_delayed IN (0,1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    status TEXT NOT NULL CHECK (status IN ('proposed', 'approved', 'rejected', 'superseded')),
    total_estimated_minutes INTEGER NOT NULL DEFAULT 0,
    available_minutes_snapshot INTEGER NOT NULL,
    assumptions_json TEXT NOT NULL DEFAULT '[]',
    clarifications_json TEXT NOT NULL DEFAULT '[]',
    blockers_json TEXT NOT NULL DEFAULT '[]',
    summary TEXT NOT NULL DEFAULT '',
    rejection_reason TEXT,
    ai_provider TEXT NOT NULL DEFAULT '',
    ai_model TEXT NOT NULL DEFAULT '',
    generation_duration_ms INTEGER,
    revision_number INTEGER NOT NULL DEFAULT 1,
    revision_of_plan_id INTEGER,
    change_summary_json TEXT NOT NULL DEFAULT '[]',
    progress_snapshot_json TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS plan_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id INTEGER NOT NULL,
    task_id INTEGER NOT NULL,
    suggested_order INTEGER NOT NULL CHECK (suggested_order >= 1),
    allocated_minutes INTEGER NOT NULL CHECK (allocated_minutes >= 0),
    explanation TEXT NOT NULL,
    is_deferred INTEGER NOT NULL DEFAULT 0 CHECK (is_deferred IN (0, 1)),
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS planning_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    plan_id INTEGER,
    mode TEXT NOT NULL CHECK (mode IN ('manual_baseline', 'nextstep_assisted')),
    duration_seconds REAL NOT NULL CHECK (duration_seconds >= 0),
    is_measured INTEGER NOT NULL DEFAULT 1 CHECK (is_measured IN (0, 1)),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    target_date TEXT,
    progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS knowledge_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    doc_type TEXT NOT NULL CHECK (doc_type IN ('business_info', 'note', 'research', 'customer_discovery', 'decision', 'assumption')),
    content TEXT NOT NULL,
    source_url TEXT,
    retrieved_at TEXT,
    tags TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workflow_definitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    assistant_role TEXT NOT NULL CHECK (assistant_role IN ('planning', 'research', 'writing', 'automation')),
    description TEXT NOT NULL,
    requires_approval INTEGER NOT NULL DEFAULT 1 CHECK (requires_approval IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS workflow_executions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    workflow_id INTEGER NOT NULL,
    assistant_role TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'PROPOSED', 'APPROVED', 'REJECTED', 'EXECUTED', 'FAILED')),
    proposal_version INTEGER NOT NULL DEFAULT 1,
    approved_version INTEGER,
    input_json TEXT NOT NULL DEFAULT '{}',
    proposed_action TEXT NOT NULL,
    ai_output_json TEXT NOT NULL DEFAULT '{}',
    assumptions_json TEXT NOT NULL DEFAULT '[]',
    expected_consequences TEXT NOT NULL DEFAULT '',
    human_decision TEXT,
    decision_notes TEXT,
    execution_result TEXT,
    external_execution_id TEXT,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    executed_at TEXT,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE,
    FOREIGN KEY (workflow_id) REFERENCES workflow_definitions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assistant_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    founder_id INTEGER NOT NULL,
    execution_id INTEGER,
    assistant_role TEXT NOT NULL CHECK (assistant_role IN ('planning', 'research', 'writing')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'archived')),
    created_at TEXT NOT NULL,
    FOREIGN KEY (founder_id) REFERENCES founders(id) ON DELETE CASCADE,
    FOREIGN KEY (execution_id) REFERENCES workflow_executions(id) ON DELETE SET NULL
);
"""


DEFAULT_WORKFLOW_DEFINITIONS = [
    ("market_report", "Market research report", "research", "Save reviewed evidence and analysis.", 1),
    ("market_action", "Research follow-up", "research", "Create a reviewed task or goal.", 1),
    (
        "planning_proposal",
        "Daily Action Plan Proposal",
        "planning",
        "Analyzes goals, tasks, deadlines, and available time to propose a prioritized daily schedule.",
        1,
    ),
    (
        "research_synthesis",
        "Research Material Synthesis",
        "research",
        "Organizes founder-supplied research and discovery notes into facts, interpretations, and assumptions.",
        1,
    ),
    (
        "writing_draft",
        "Business Document First Draft",
        "writing",
        "Generates structured first drafts of launch checklists, outreach messages, or business plans.",
        1,
    ),
    (
        "external_webhook_action",
        "Optional External Automation Dispatch",
        "automation",
        "Dispatches an approved payload to a configured self-hosted n8n webhook.",
        1,
    ),
]


def get_connection(db_path: str) -> sqlite3.Connection:
    """Create a configured SQLite connection."""
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: str) -> None:
    """Initialize SQLite tables and default workflow definitions if they do not exist."""
    conn = get_connection(db_path)
    try:
        conn.executescript(SCHEMA_SQL)
        task_columns = {row["name"] for row in conn.execute("PRAGMA table_info(tasks)")}
        if "is_delayed" not in task_columns:
            conn.execute("ALTER TABLE tasks ADD COLUMN is_delayed INTEGER NOT NULL DEFAULT 0 CHECK (is_delayed IN (0,1))")
        conn.execute("UPDATE tasks SET is_delayed=0 WHERE status='completed' AND is_delayed=1")
        plan_columns = {row["name"] for row in conn.execute("PRAGMA table_info(plans)")}
        plan_migrations = {
            "revision_number": "INTEGER NOT NULL DEFAULT 1",
            "revision_of_plan_id": "INTEGER",
            "change_summary_json": "TEXT NOT NULL DEFAULT '[]'",
            "progress_snapshot_json": "TEXT NOT NULL DEFAULT '[]'",
        }
        for column, definition in plan_migrations.items():
            if column not in plan_columns:
                conn.execute(f"ALTER TABLE plans ADD COLUMN {column} {definition}")
        conn.execute("CREATE INDEX IF NOT EXISTS plan_revision_lookup ON plans(revision_of_plan_id)")
        conn.executemany(
            """
            INSERT OR IGNORE INTO workflow_definitions (key, name, assistant_role, description, requires_approval)
            VALUES (?, ?, ?, ?, ?)
            """,
            DEFAULT_WORKFLOW_DEFINITIONS,
        )
        conn.commit()
    finally:
        conn.close()


@contextmanager
def db_session(db_path: str) -> Iterator[sqlite3.Connection]:
    """Context manager yielding a SQLite connection with commit/rollback handling."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
