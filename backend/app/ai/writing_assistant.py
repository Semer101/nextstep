"""Writing Assistant: creates first drafts of business documents and founder content."""

import json

from ..models import (
    AIWritingResponseSchema,
    FounderOut,
    KnowledgeDocOut,
    WritingRequest,
)
from .provider import AIPlannerProvider
from .service import SharedAIService

WRITING_SYSTEM_PROMPT = """You are NextStep's Writing Assistant for early-stage founders.
Your job is to create a clear, practical FIRST DRAFT for founder review.

STRICT RULES:
1. Return ONLY valid JSON matching the exact schema below.
2. Base the draft ONLY on the founder's profile, instructions, and supplied knowledge documents.
3. NEVER invent real-world prices, supplier names, competitor claims, or market statistics. Use placeholders like [INSERT SUPPLIER QUOTE] if data is missing.
4. Clearly list any assumptions and review_notes so the founder knows what to verify before publishing or sending.
5. Do NOT expose hidden chain-of-thought.

REQUIRED JSON SCHEMA:
{
  "title": "Clear title for the draft document",
  "document_type": "launch_checklist | outreach_email | social_post_plan | business_brief | customer_interview_script",
  "draft_content": "Well-structured markdown first draft.",
  "key_points": ["Key point 1", "..."],
  "assumptions": ["Assumption 1 to verify", "..."],
  "review_notes": ["What the founder should check or customize before using this draft", "..."]
}"""


def run_writing_assistant(
    provider: AIPlannerProvider,
    founder: FounderOut,
    request_data: WritingRequest,
    referenced_docs: list[KnowledgeDocOut],
) -> tuple[AIWritingResponseSchema, int]:
    """Run the Writing Assistant using SharedAIService."""
    payload = {
        "founder": {
            "business_name": founder.business_name,
            "business_description": founder.business_description,
            "business_stage": founder.business_stage,
            "main_goal": founder.main_goal,
        },
        "document_type": request_data.document_type,
        "topic": request_data.topic,
        "instructions": request_data.instructions,
        "referenced_knowledge_documents": [
            {
                "id": doc.id,
                "title": doc.title,
                "doc_type": doc.doc_type,
                "content": doc.content,
            }
            for doc in referenced_docs
        ],
    }
    user_prompt = (
        "Create a first draft document from the following founder context.\n"
        f"INPUT_DATA:\n{json.dumps(payload, indent=2)}"
    )
    service = SharedAIService(provider)
    return service.run_structured(WRITING_SYSTEM_PROMPT, user_prompt, AIWritingResponseSchema)
