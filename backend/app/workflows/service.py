"""Internal workflow execution service with optional n8n webhook provider."""

from abc import ABC, abstractmethod
import sqlite3
from typing import Optional
import httpx

from ..config import Settings
from ..ai.market import render_report
from ..models import GoalCreate, TaskCreate, KnowledgeDocCreate, WorkflowExecutionOut
from .. import repository


class AutomationProviderError(Exception):
    """Raised when an external automation provider fails."""


class AutomationProvider(ABC):
    """Interface for executing approved workflow actions."""

    @abstractmethod
    def dispatch(self, execution: WorkflowExecutionOut) -> tuple[str, Optional[str]]:
        """Execute an approved workflow and return (result_summary, external_execution_id)."""


class LocalWorkflowExecutor(AutomationProvider):
    """Executes approved internal NextStep actions (e.g., saving to Knowledge Base / Drafts)."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def dispatch(self, execution: WorkflowExecutionOut) -> tuple[str, Optional[str]]:
        role = execution.assistant_role
        out = execution.ai_output

        if execution.workflow_key == "market_report":
            doc = repository.create_knowledge_doc(
                self.conn, execution.founder_id,
                KnowledgeDocCreate(title="Market research: " + execution.input_data["idea"],
                                   doc_type="research", content=render_report(out),
                                   retrieved_at=out["sources"][0]["retrieved_at"],
                                   tags="market-research,approved,tavily"),
            )
            return f"Saved market report and sources to Knowledge Base (Doc #{doc.id}).", None

        if execution.workflow_key == "market_action":
            details = {"title": out["title"], "description": f"From market report #{out['report_id']}"}
            if out["kind"] == "task":
                task = repository.create_task(self.conn, execution.founder_id,
                                              TaskCreate(**details, estimated_minutes=30))
                return f"Created task #{task.id}.", None
            goal = repository.create_goal(self.conn, execution.founder_id, GoalCreate(**details))
            return f"Created goal #{goal.id}.", None

        if role == "research":
            topic = str(execution.input_data.get("topic") or "Research Synthesis")
            summary = str(out.get("summary") or "")
            facts = out.get("founder_provided_facts") or []
            interp = out.get("ai_interpretations") or []
            assumptions = out.get("unverified_assumptions") or []
            body = (
                f"Summary:\n{summary}\n\n"
                f"Founder-Provided Facts:\n- " + "\n- ".join(str(x) for x in facts) + "\n\n"
                f"AI Interpretations:\n- " + "\n- ".join(str(x) for x in interp) + "\n\n"
                f"Unverified Assumptions:\n- " + "\n- ".join(str(x) for x in assumptions)
            )
            doc = repository.create_knowledge_doc(
                self.conn,
                execution.founder_id,
                KnowledgeDocCreate(
                    title=f"Research: {topic}",
                    doc_type="research",
                    content=body,
                    source_url=execution.input_data.get("source_url"),
                    retrieved_at=execution.input_data.get("retrieved_at"),
                    tags="research-assistant,approved",
                ),
            )
            return f"Saved approved research synthesis to Knowledge Base (Doc #{doc.id}).", None

        if role == "writing":
            title = str(out.get("title") or execution.input_data.get("topic") or "Draft")
            content = str(out.get("draft_content") or "")
            draft = repository.create_assistant_draft(
                self.conn,
                founder_id=execution.founder_id,
                execution_id=execution.id,
                assistant_role="writing",
                title=title,
                content=content,
                metadata={
                    "document_type": out.get("document_type"),
                    "assumptions": out.get("assumptions", []),
                    "review_notes": out.get("review_notes", []),
                },
                status="approved",
            )
            return f"Saved approved draft '{draft.title}' (Draft #{draft.id}).", None

        if role == "planning":
            return "Planning proposal approved and recorded in execution history.", None

        return f"Executed approved action: {execution.proposed_action}", None


class N8nWebhookProvider(AutomationProvider):
    """Optional self-hosted n8n webhook dispatcher (never called without backend approval)."""

    def __init__(self, webhook_url: str, timeout_seconds: float = 15.0) -> None:
        self.webhook_url = webhook_url
        self.timeout_seconds = timeout_seconds

    def dispatch(self, execution: WorkflowExecutionOut) -> tuple[str, Optional[str]]:
        payload = {
            "execution_id": execution.id,
            "workflow_key": execution.workflow_key,
            "proposal_version": execution.proposal_version,
            "approved_version": execution.approved_version,
            "proposed_action": execution.proposed_action,
            "ai_output": execution.ai_output,
        }
        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                resp = client.post(self.webhook_url, json=payload)
        except httpx.HTTPError as exc:
            raise AutomationProviderError(f"Failed to reach n8n webhook: {exc}") from exc

        if resp.status_code >= 400:
            raise AutomationProviderError(
                f"n8n webhook returned status {resp.status_code}: {resp.text[:250]}"
            )
        ext_id = None
        try:
            data = resp.json()
            if isinstance(data, dict) and data.get("executionId"):
                ext_id = str(data["executionId"])
        except ValueError:
            pass
        return f"Dispatched to n8n webhook (HTTP {resp.status_code}).", ext_id


def execute_approved_workflow(
    conn: sqlite3.Connection,
    settings: Settings,
    execution_id: int,
) -> WorkflowExecutionOut:
    """
    Execute a workflow ONLY if it is in APPROVED status and its approved_version
    matches the current proposal_version.
    """
    execution = repository.get_workflow_execution(conn, execution_id)
    if not execution:
        raise LookupError("Workflow execution not found.")
    if execution.workflow_key in ("market_report", "market_action") and not conn.in_transaction:
        # Serialize the approval check and write for duplicate execute requests.
        conn.execute("BEGIN IMMEDIATE")
        execution = repository.get_workflow_execution(conn, execution_id)
        if not execution:
            raise LookupError("Workflow execution not found.")
    if execution.status != "APPROVED":
        raise ValueError(
            f"Execution blocked: status is '{execution.status}', expected 'APPROVED'."
        )
    if execution.approved_version != execution.proposal_version:
        raise ValueError(
            "Execution blocked: proposal was edited after approval and must be re-approved."
        )

    if execution.workflow_key == "external_webhook_action":
        if not settings.n8n_webhook_url:
            raise ValueError(
                "Optional n8n webhook is not configured (set N8N_WEBHOOK_URL in backend/.env)."
            )
        provider: AutomationProvider = N8nWebhookProvider(
            settings.n8n_webhook_url, settings.n8n_timeout_seconds
        )
    else:
        provider = LocalWorkflowExecutor(conn)

    try:
        result_text, ext_id = provider.dispatch(execution)
    except AutomationProviderError as exc:
        repository.mark_workflow_failed(conn, execution_id, str(exc))
        raise

    return repository.mark_workflow_executed(conn, execution_id, result_text, ext_id)
