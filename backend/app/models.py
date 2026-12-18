"""Pydantic models for NextStep API and AI planning validation."""

from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


ImportanceLevel = Literal["low", "medium", "high", "critical"]
UrgencyLevel = Literal["low", "medium", "high", "critical"]
TaskStatus = Literal["todo", "in_progress", "completed", "blocked"]
PlanStatus = Literal["proposed", "approved", "rejected", "superseded"]
BusinessStage = Literal["idea", "validation", "mvp", "early_traction", "growth"]


class FounderCreate(BaseModel):
    business_name: str = Field(..., min_length=1, max_length=120)
    business_description: str = Field(..., min_length=1, max_length=600)
    business_stage: BusinessStage = "mvp"
    main_goal: str = Field(..., min_length=1, max_length=300)
    available_minutes_per_day: int = Field(..., ge=15, le=960)


class FounderUpdate(BaseModel):
    business_name: Optional[str] = Field(None, min_length=1, max_length=120)
    business_description: Optional[str] = Field(None, min_length=1, max_length=600)
    business_stage: Optional[BusinessStage] = None
    main_goal: Optional[str] = Field(None, min_length=1, max_length=300)
    available_minutes_per_day: Optional[int] = Field(None, ge=15, le=960)


class FounderOut(BaseModel):
    is_demo: bool = False
    id: int
    business_name: str
    business_description: str
    business_stage: str
    main_goal: str
    available_minutes_per_day: int
    created_at: str


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    description: str = Field(default="", max_length=1000)
    deadline: Optional[str] = Field(default=None, max_length=40)
    estimated_minutes: int = Field(..., ge=5, le=960)
    importance: ImportanceLevel = "medium"
    urgency: UrgencyLevel = "medium"
    dependencies: str = Field(default="", max_length=400)
    status: TaskStatus = "todo"
    is_delayed: bool = False


class TaskUpdate(BaseModel):
    expected_updated_at: Optional[str] = Field(None, max_length=64)
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    description: Optional[str] = Field(None, max_length=1000)
    deadline: Optional[str] = Field(None, max_length=40)
    estimated_minutes: Optional[int] = Field(None, ge=5, le=960)
    importance: Optional[ImportanceLevel] = None
    urgency: Optional[UrgencyLevel] = None
    dependencies: Optional[str] = Field(None, max_length=400)
    status: Optional[TaskStatus] = None
    is_delayed: Optional[bool] = None


class TaskOut(BaseModel):
    id: int
    founder_id: int
    title: str
    description: str
    deadline: Optional[str]
    estimated_minutes: int
    importance: ImportanceLevel
    urgency: UrgencyLevel
    dependencies: str
    status: TaskStatus
    is_delayed: bool = False
    created_at: str
    updated_at: str


class PlanItemOut(BaseModel):
    id: int
    plan_id: int
    task_id: int
    task_title: str
    task_status: TaskStatus
    task_is_delayed: bool = False
    task_estimated_minutes: int
    suggested_order: int
    allocated_minutes: int
    explanation: str
    is_deferred: bool


class PlanItemUpdate(BaseModel):
    id: Optional[int] = None
    task_id: int
    suggested_order: int = Field(..., ge=1)
    allocated_minutes: int = Field(..., ge=0, le=960)
    explanation: str = Field(..., min_length=1, max_length=600)
    is_deferred: bool = False


class PlanItemsUpdateRequest(BaseModel):
    items: list[PlanItemUpdate] = Field(..., min_length=1)


class PlanRejectRequest(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=400)


class PlanGenerateRequest(BaseModel):
    context_note: Optional[str] = Field(default=None, max_length=500)
    available_minutes_override: Optional[int] = Field(default=None, ge=15, le=960)
    manual_planning_seconds: Optional[float] = Field(default=None, ge=0)


class PlanOut(BaseModel):
    id: int
    founder_id: int
    created_at: str
    reviewed_at: Optional[str]
    status: PlanStatus
    total_estimated_minutes: int
    available_minutes_snapshot: int
    assumptions: list[str]
    clarifications: list[str]
    blockers: list[str]
    summary: str
    rejection_reason: Optional[str]
    ai_provider: str
    ai_model: str
    generation_duration_ms: Optional[int]
    revision_number: int = 1
    revision_of_plan_id: Optional[int] = None
    change_summary: list[str] = Field(default_factory=list)
    progress_snapshot: list[dict[str, object]] = Field(default_factory=list)
    items: list[PlanItemOut]


class AIPlanItemSchema(BaseModel):
    """Strict schema validated against raw AI JSON output."""

    task_id: int
    suggested_order: int = Field(..., ge=1)
    allocated_minutes: int = Field(..., ge=0, le=960)
    explanation: str = Field(..., min_length=5, max_length=500)
    is_deferred: bool = False


class AIPlanResponseSchema(BaseModel):
    """Strict schema for the full AI planner response."""

    summary: str = Field(..., min_length=10, max_length=800)
    assumptions: list[str] = Field(default_factory=list)
    clarifications: list[str] = Field(default_factory=list)
    blockers: list[str] = Field(default_factory=list)
    items: list[AIPlanItemSchema] = Field(..., min_length=1)

    @field_validator("assumptions", "clarifications", "blockers")
    @classmethod
    def strip_empty_strings(cls, values: list[str]) -> list[str]:
        return [v.strip() for v in values if isinstance(v, str) and v.strip()]


class PlanningSessionCreate(BaseModel):
    plan_id: Optional[int] = None
    mode: Literal["manual_baseline", "nextstep_assisted"]
    duration_seconds: float = Field(..., ge=0, le=86400)
    is_measured: bool = True
    notes: str = Field(default="", max_length=400)


class TimeSavedSummaryOut(BaseModel):
    founder_id: int
    manual_sessions_count: int
    assisted_sessions_count: int
    avg_manual_seconds: Optional[float]
    avg_assisted_seconds: Optional[float]
    estimated_time_saved_seconds: Optional[float]
    estimated_time_saved_percent: Optional[float]
    note: str


# --- Goals ---

GoalStatus = Literal["active", "completed", "paused"]


class GoalCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    description: str = Field(default="", max_length=1000)
    target_date: Optional[str] = Field(default=None, max_length=40)
    progress_percent: int = Field(default=0, ge=0, le=100)
    status: GoalStatus = "active"


class GoalUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    description: Optional[str] = Field(None, max_length=1000)
    target_date: Optional[str] = Field(None, max_length=40)
    progress_percent: Optional[int] = Field(None, ge=0, le=100)
    status: Optional[GoalStatus] = None


class GoalOut(BaseModel):
    id: int
    founder_id: int
    title: str
    description: str
    target_date: Optional[str]
    progress_percent: int
    status: GoalStatus
    created_at: str
    updated_at: str


# --- Knowledge Base ---

KnowledgeDocType = Literal[
    "business_info",
    "note",
    "research",
    "customer_discovery",
    "decision",
    "assumption",
]


class KnowledgeDocCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=180)
    doc_type: KnowledgeDocType = "note"
    content: str = Field(..., min_length=1, max_length=10000)
    source_url: Optional[str] = Field(default=None, max_length=500)
    retrieved_at: Optional[str] = Field(default=None, max_length=60)
    tags: str = Field(default="", max_length=300)


class KnowledgeDocUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=180)
    doc_type: Optional[KnowledgeDocType] = None
    content: Optional[str] = Field(None, min_length=1, max_length=10000)
    source_url: Optional[str] = Field(None, max_length=500)
    retrieved_at: Optional[str] = Field(None, max_length=60)
    tags: Optional[str] = Field(None, max_length=300)


class KnowledgeDocOut(BaseModel):
    id: int
    founder_id: int
    title: str
    doc_type: KnowledgeDocType
    content: str
    source_url: Optional[str]
    retrieved_at: Optional[str]
    tags: str
    created_at: str
    updated_at: str


# --- Research & Writing Assistants ---


class ResearchRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=240)
    supplied_material: str = Field(..., min_length=10, max_length=12000)
    source_url: Optional[str] = Field(default=None, max_length=500)
    retrieved_at: Optional[str] = Field(default=None, max_length=60)
    knowledge_doc_ids: list[int] = Field(default_factory=list)


class ExternalSourceFact(BaseModel):
    fact: str = Field(..., min_length=3, max_length=500)
    source_url: Optional[str] = Field(default=None, max_length=500)
    retrieved_at: Optional[str] = Field(default=None, max_length=60)


class AIResearchResponseSchema(BaseModel):
    summary: str = Field(..., min_length=10, max_length=1200)
    founder_provided_facts: list[str] = Field(default_factory=list)
    external_source_facts: list[ExternalSourceFact] = Field(default_factory=list)
    ai_interpretations: list[str] = Field(default_factory=list)
    unverified_assumptions: list[str] = Field(default_factory=list)
    suggested_next_steps: list[str] = Field(default_factory=list)


class WritingRequest(BaseModel):
    document_type: Literal[
        "launch_checklist",
        "outreach_email",
        "social_post_plan",
        "business_brief",
        "customer_interview_script",
    ] = "launch_checklist"
    topic: str = Field(..., min_length=2, max_length=240)
    instructions: str = Field(default="", max_length=2000)
    knowledge_doc_ids: list[int] = Field(default_factory=list)


class AIWritingResponseSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    document_type: str = Field(..., min_length=2, max_length=60)
    draft_content: str = Field(..., min_length=20, max_length=12000)
    key_points: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    review_notes: list[str] = Field(default_factory=list)


# --- Workflows & Versioned Human Approval ---

WorkflowExecutionStatus = Literal[
    "PENDING", "PROPOSED", "APPROVED", "REJECTED", "EXECUTED", "FAILED"
]


class WorkflowDefinitionOut(BaseModel):
    id: int
    key: str
    name: str
    assistant_role: str
    description: str
    requires_approval: bool
    is_active: bool


class WorkflowExecutionOut(BaseModel):
    id: int
    founder_id: int
    workflow_id: int
    workflow_key: str
    workflow_name: str
    assistant_role: str
    status: WorkflowExecutionStatus
    proposal_version: int
    approved_version: Optional[int]
    input_data: dict
    proposed_action: str
    ai_output: dict
    assumptions: list[str]
    expected_consequences: str
    human_decision: Optional[str]
    decision_notes: Optional[str]
    execution_result: Optional[str]
    external_execution_id: Optional[str]
    created_at: str
    reviewed_at: Optional[str]
    executed_at: Optional[str]


class WorkflowExecutionEditRequest(BaseModel):
    proposed_action: Optional[str] = Field(None, min_length=3, max_length=500)
    ai_output: Optional[dict] = None
    expected_consequences: Optional[str] = Field(None, max_length=600)


class WorkflowDecisionRequest(BaseModel):
    notes: Optional[str] = Field(default=None, max_length=500)


class AssistantDraftOut(BaseModel):
    id: int
    founder_id: int
    execution_id: Optional[int]
    assistant_role: str
    title: str
    content: str
    metadata: dict
    status: str
    created_at: str
