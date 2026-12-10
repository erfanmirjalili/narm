/**
 * Tests must never call a real LLM.
 *
 * Local `web/.env` may contain real provider credentials, and several
 * integration tests import `dotenv/config`. This setup runs before each test
 * module and forces the deterministic mock, while `dotenv` (which does not
 * override existing variables by default) leaves these values alone.
 */
process.env.LLM_PROVIDER = "mock";
process.env.TUTOR_PROVIDER = "mock";
process.env.FEEDBACK_PROVIDER = "mock";

delete process.env.LLM_API_KEY;
delete process.env.LLM_BASE_URL;
delete process.env.LLM_MODEL;
delete process.env.LLM_TIMEOUT_MS;
delete process.env.LLM_MAX_ATTEMPTS;
