"""Tests for Knowledge Base CRUD, search, filtering, and founder isolation."""


def test_knowledge_base_crud_search_and_filter(client, sample_founder):
    fid = sample_founder["id"]

    d1 = client.post(
        f"/api/founders/{fid}/knowledge",
        json={
            "title": "Supplier Pricing Sheet",
            "doc_type": "research",
            "content": "Organic cotton jersey quote is $8.50/unit at MOQ 150.",
            "source_url": "https://example.com/quote",
            "retrieved_at": "2026-12-16",
            "tags": "suppliers,pricing",
        },
    )
    assert d1.status_code == 201

    d2 = client.post(
        f"/api/founders/{fid}/knowledge",
        json={
            "title": "ICP Decision",
            "doc_type": "decision",
            "content": "Targeting remote professionals aged 25-35.",
            "tags": "icp",
        },
    )
    assert d2.status_code == 201

    # Search by query
    q_resp = client.get(f"/api/founders/{fid}/knowledge", params={"q": "Organic"})
    assert q_resp.status_code == 200
    assert len(q_resp.json()) == 1
    assert q_resp.json()[0]["title"] == "Supplier Pricing Sheet"

    # Filter by doc_type
    type_resp = client.get(f"/api/founders/{fid}/knowledge", params={"doc_type": "decision"})
    assert len(type_resp.json()) == 1
    assert type_resp.json()[0]["title"] == "ICP Decision"

    # Search with no matches
    empty_resp = client.get(f"/api/founders/{fid}/knowledge", params={"q": "nonexistent_xyz"})
    assert empty_resp.json() == []

    # Update & delete
    doc_id = d1.json()["id"]
    upd = client.patch(f"/api/knowledge/{doc_id}", json={"tags": "suppliers,verified"})
    assert upd.status_code == 200
    assert upd.json()["tags"] == "suppliers,verified"

    assert client.delete(f"/api/knowledge/{doc_id}").status_code == 204
    assert client.delete(f"/api/knowledge/{doc_id}").status_code == 404


def test_knowledge_validation_and_founder_isolation(
    client, sample_founder, second_founder, sample_knowledge_docs
):
    assert (
        client.post(
            f"/api/founders/{sample_founder['id']}/knowledge",
            json={"title": "Bad", "doc_type": "invalid_type", "content": "text"},
        ).status_code
        == 422
    )
    assert client.get("/api/founders/9999/knowledge").status_code == 404
    assert client.get(f"/api/founders/{second_founder['id']}/knowledge").json() == []
