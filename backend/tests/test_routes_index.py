from app.core.intelligence import build_index


def test_literal_route_is_a_hint_on_its_handler():
    source = """@router.get("/widgets/{id}")
def widget(id):
    return find(id)

@router.post(PATH)
def dynamic(): pass
"""
    index = build_index([dict(path="api.py", language="Python", content=source, loc=6)])
    handler, dynamic = index["symbols"]
    assert handler["routes"] == ["GET /widgets/{id}"]
    assert handler["start"] == 2
    assert "routes" not in dynamic
