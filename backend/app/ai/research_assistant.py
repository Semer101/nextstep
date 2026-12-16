"""Research Assistant: organizes founder-supplied research and discovery material."""

import json

from ..models import (
    AIResearchResponseSchema,
    FounderOut,
    KnowledgeDocOut,
    ResearchRequest,
)
from .provider import AIPlannerProvider
from .service import SharedAIService

RESEARCH_SYSTEM_PROMPT = """You are NextStep's Research Assistant for early-stage founders.
Your job is to organize ONLY the research material and knowledge documents supplied by the founder.

STRICT RULES:
1. Return ONLY valid JSON matching the exact schema below.
2. NEVER fabricate citations, URLs, competitor data, customer quotes, or market statistics.
3. Explicitly separate:
   - founder_provided_facts: facts directly stated by the founder.
   - external_source_facts: facts from an external source ONLY if a source_url or retrieved_at was supplied in the input; preserve the exact source_url and retrieved_at.
   - ai_interpretations: analytical takeaways or patterns you infer from the supplied text.
   - unverified_assumptions: claims or gaps that still need validation.
4. Do NOT expose hidden chain-of-thought. Keep every point concise and checkable.

REQUIRED JSON SCHEMA:
{
  "summary": "2-3 sentence synthesis of the supplied research.",
  "founder_provided_facts": ["Fact directly from founder input", "..."],
  "external_source_facts": [
    {"fact": "Fact from supplied source", "source_url": "https://... or null", "retrieved_at": "YYYY-MM-DD or null"}
  ],
  "ai_interpretations": ["Pattern or implication inferred from the material", "..."],
  "unverified_assumptions": ["Assumption requiring verification", "..."],
  "suggested_next_steps": ["Concrete validation step for the founder", "..."]
}"""


def run_research_assistant(
    provider: AIPlannerProvider,
    founder: FounderOut,
    request_data: ResearchRequest,
    referenced_docs: list[KnowledgeDocOut],
) -> tuple[AIResearchResponseSchema, int]:
    """Run the Research Assistant using SharedAIService."""
    payload = {
        "founder": {
            "business_name": founder.business_name,
            "business_stage": founder.business_stage,
            "main_goal": founder.main_goal,
        },
        "research_topic": request_data.topic,
        "supplied_material": request_data.supplied_material,
        "supplied_source_url": request_data.source_url,
        "supplied_retrieved_at": request_data.retrieved_at,
        "referenced_knowledge_documents": [
            {
                "id": doc.id,
                "title": doc.title,
                "doc_type": doc.doc_type,
                "content": doc.content,
                "source_url": doc.source_url,
                "retrieved_at": doc.retrieved_at,
            }
            for doc in referenced_docs
        ],
    }
    user_prompt = (
        "Organize the following founder-supplied research material into the required JSON schema.\n"
        f"INPUT_DATA:\n{json.dumps(payload, indent=2)}"
    )
    service = SharedAIService(provider)
    return service.run_structured(RESEARCH_SYSTEM_PROMPT, user_prompt, AIResearchResponseSchema)
