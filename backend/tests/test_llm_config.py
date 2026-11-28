from app.services import llm_config

# conftest replaces get_groq_llm in every test; keep the real one. Building the client
# makes no network call.
real_get_groq_llm = llm_config.get_groq_llm


def test_groq_llm_uses_the_configured_model(monkeypatch):
    monkeypatch.setattr(llm_config.settings, "GROQ_API_KEY", "gsk_test")
    monkeypatch.setattr(llm_config.settings, "GROQ_MODEL", "openai/gpt-oss-20b")

    llm = real_get_groq_llm()

    assert llm is not None
    assert llm.model_name == "openai/gpt-oss-20b"


def test_groq_llm_is_off_without_a_key(monkeypatch):
    monkeypatch.setattr(llm_config.settings, "GROQ_API_KEY", "")

    assert real_get_groq_llm() is None
