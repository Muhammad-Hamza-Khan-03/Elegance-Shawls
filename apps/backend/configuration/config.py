from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

load_dotenv()


class settings(BaseSettings):
    app_name: str = "Products API"
    environment: str = "development"
    allowed_origins: str = "http://localhost:3000"
    # Legacy shared key. Ignored unless ADMIN_LEGACY_KEY_EXPIRES_AT (ISO 8601 with offset, e.g.
    # 2026-12-31T00:00:00+00:00) is a future instant; after it passes the key stops working with no redeploy.
    admin_api_key: str = ""
    admin_legacy_key_expires_at: str = ""
    # Individual admin accounts: server-side sessions and per-account login lockout.
    admin_session_ttl_seconds: int = 8 * 3600
    admin_login_max_failures: int = 5
    admin_login_lockout_seconds: int = 15 * 60
    # Shared with the storefront server so server-rendered reads, which all come
    # from one address, are not limited as if they were a single client.
    internal_api_token: str = ""
    public_rate_limit_per_minute: int = 120
    admin_rate_limit_per_minute: int = 60
    local_rate_limit_max_keys: int = 10_000
    # Admin photo uploads go to an S3-compatible bucket (Cloudflare R2). All of endpoint, keys and public URL must be set, else
    # uploads answer 503. The endpoint may be the R2 form https://<account>.r2.cloudflarestorage.com[/bucket].
    upload_s3_endpoint: str = ""
    upload_s3_bucket: str = ""
    upload_s3_access_key_id: str = ""
    upload_s3_secret_access_key: str = ""
    upload_public_base_url: str = ""   # public origin of the bucket (r2.dev subdomain or custom domain), no trailing slash
    # New uploads are refused once the bucket holds this share of the free allowance (Cloudflare R2 free tier: 10 GB). Images already stored keep working.
    upload_storage_limit_bytes: int = 10_000_000_000
    upload_block_at_percent: int = 90
    upload_max_bytes: int = 4_000_000  # stays under the 4.5 MB request limit of the Vercel proxy in front of this route

    # Assistant answers from the live catalogue (parser + search) instead of the scripted demo. ASSISTANT_CATALOGUE=true.
    assistant_catalogue: bool = False
    # Percentage of anonymous sessions that get the grounded assistant while ASSISTANT_CATALOGUE is on (sticky per session id). 100 = everyone (unchanged behaviour); 0 = nobody.
    assistant_rollout_percent: int = Field(default=100, ge=0, le=100)
    # Let the LLM gateway (LLM_CHAIN_DEFAULT) write the assistant's wording. It never picks products, prices or actions.
    assistant_llm: bool = False
    # Semantic neighbours of a query with no shopping word (shawl/colour/season...) are dropped beyond this cosine distance.
    # 0.18 from evals/roman_urdu_retrieval_eval.py: 0% off-topic false positives at <=0.20, 15% at 0.22.
    semantic_max_distance: float = 0.18

    # Customer authentication (M4). Off by default: nothing is accepted until an operator sets every value below. The provider is
    # one of the customer_identities providers (google|phone); the issuer's signing keys come from the https JWKS URL.
    customer_auth_enabled: bool = False
    customer_auth_provider: str = ""
    customer_auth_issuer: str = ""
    customer_auth_audience: str = ""
    customer_auth_jwks_url: str = ""
    customer_auth_jwks_ttl_seconds: int = 3600
    customer_auth_jwks_min_refresh_seconds: int = 60
    customer_session_ttl_seconds: int = 7 * 86400
    customer_session_max_active: int = 5
    customer_auth_rate_limit_per_minute: int = 10
    # Batch A only: explicit event attribution is off by default and limited to isolated staging.
    customer_anonymous_merge_enabled: bool = False
    # M4 Batch B: explicit opt-in to the synthetic staging path; never production memory.
    recommendations_enabled: bool = False
    recommendations_synthetic_only: bool = True
    recommendations_experiment_enabled: bool = False

    # Phase 1 ingestion. Empty/unauthorized by default so nothing can fetch until an
    # operator deliberately configures one authorized source.
    # JSON list of sources (id, name, domain, authorized, allowed_hosts, image_hosts). When set it replaces
    # the single-source INGESTION_SOURCE_* settings below; when empty those still define one source.
    ingestion_sources: str = ""
    ingestion_source_id: str = "primary"
    ingestion_source_name: str = ""
    ingestion_source_domain: str = ""
    ingestion_source_authorized: bool = False
    # Additional exact hosts (comma-separated) that belong to the same source, e.g. "www.example.com".
    # Redirects may move between the source domain and these hosts and nowhere else.
    ingestion_allowed_hosts: str = ""
    # Extra https hosts (comma-separated) product images may be served from, e.g. a CDN.
    ingestion_image_hosts: str = ""
    ingestion_connect_timeout_seconds: float = 5.0
    ingestion_read_timeout_seconds: float = 10.0
    ingestion_max_response_bytes: int = 2_000_000
    ingestion_max_redirects: int = 3
    ingestion_domain_min_interval_seconds: float = 2.0
    ingestion_job_max_attempts: int = 3
    ingestion_job_lease_seconds: int = 120
    ingestion_job_backoff_seconds: int = 30
    # One-shot refresh (python -m ingestion.worker --once). Sitemap is always on an approved host.
    ingestion_sitemap_path: str = "/sitemap.xml"
    ingestion_max_urls_per_source: int = 500
    ingestion_max_sitemaps: int = 50
    ingestion_run_max_seconds: int = 2700
    # Comma-separated extracted categories to keep (shawl, stole, scarf). Empty = no category filter.
    ingestion_allowed_categories: str = ""

    # PostgreSQL is the sole database and is required by the API and the ingestion worker.
    database_url: str = ""
    pg_pool_size: int = 5
    pg_max_overflow: int = 5
    pg_pool_timeout_seconds: float = 5.0
    pg_connect_timeout_seconds: float = 3.0

    # Redis/arq for new AI workloads and shared rate limits. Empty = disabled.
    redis_url: str = ""
    redis_connect_timeout_seconds: float = 1.0
    worker_queue: str = "elegance:ai:default"
    worker_max_jobs: int = 4
    worker_job_timeout_seconds: int = 120
    worker_max_tries: int = 3

    # WhatsApp bridge (optional, off by default = wa.me link mode). This is the only place the switch is parsed.
    whatsapp_bridge_enabled: bool = False
    whatsapp_bridge_token: str = ""
    whatsapp_bridge_url: str = "http://whatsapp-bridge:3000"
    whatsapp_bot_pause_hours: int = 12
    # Rollout guard: comma-separated numbers. When set the bot replies only to them (it still records everywhere).
    whatsapp_reply_allowlist: str = ""
    # Voice notes (Phase 4): the bridge holds the audio in memory for minutes; the consumer transcribes it with a SELF-HOSTED or
    # no-training OpenAI-compatible endpoint, then deletes it. Raw audio is never stored. Off unless the privacy class is declared.
    whatsapp_voice_enabled: bool = False
    whatsapp_asr_url: str = ""
    whatsapp_asr_model: str = "whisper-1"
    whatsapp_asr_api_key: str = ""
    whatsapp_asr_privacy: str = ""      # self_hosted | no_training
    # Customer photos -> similar catalogue products (Phase 4+). The photo is held in bridge memory, embedded by a LOCAL CLIP model
    # (IMAGE_MATCH_MODEL_PATH = a directory you fetched yourself; nothing is downloaded or sent anywhere) and discarded.
    whatsapp_image_enabled: bool = False
    image_match_model_path: str = ""
    image_match_model_revision: str = ""      # tree digest from `python -m embeddings.providers.local_e5 <dir>`; a swapped model fails closed
    image_match_min_similarity: float = 0.8   # cosine, calibrated on the local catalogue: phone-style copies of a product score 0.92-0.97, other products 0.64-0.73, a flat unrelated colour 0.76
    image_match_max_results: int = 3
    # Catalogue assistant on WhatsApp (deterministic: parser + live catalogue search; never an LLM). Needs the storefront URL for links.
    whatsapp_assistant_enabled: bool = False
    # Operator opt-in: WhatsApp chat text may go to the LLM_PRODUCTION_CHAIN even when it contains training (free-tier) providers such as Groq/Gemini.
    # Off keeps the strict no-training chain. Only this channel is affected; the web assistant's saved-memory gate is unchanged.
    whatsapp_llm_allow_training: bool = False
    whatsapp_site_url: str = ""
    # A backlog replayed after downtime must never trigger replies to old messages.
    whatsapp_reply_max_age_seconds: int = 900

    # Anonymous interaction events. The signing key is required to accept events.
    session_signing_key: str = ""
    events_max_batch: int = 20
    events_max_body_bytes: int = 32_768
    events_rate_limit_per_minute: int = 30
    events_retention_months: int = 18

    # LLM gateway (logical names -> provider chains, env-only; keys live in provider env vars).
    llm_chain_default: str = ""
    llm_production_chain: str = ""
    llm_free_tier_providers: str = "groq,gemini,openrouter"
    # M4 privacy gate: "provider=policy" pairs. Training-enabled providers also need a complete,
    # use-case-scoped JSON control record in LLM_PROVIDER_CONTROL_RECORDS; empty = deny.
    llm_provider_training_policies: str = ""
    llm_provider_control_records: str = ""
    # Privacy readiness only: extraction is permanently off until the M4-C promotion packet is approved.
    memory_extraction_enabled: bool = False
    llm_daily_budget_usd: float = 1.0
    llm_environment_budget_usd: float = 10.0
    llm_budget_warn_ratio: float = 0.8
    # Applied only when a provider reports no cost; 0 = unpriced (free tiers, local models).
    llm_price_per_million_input_usd: float = 0.0
    llm_price_per_million_output_usd: float = 0.0
    llm_max_attempts: int = 3
    llm_timeout_seconds: float = 20.0
    # Staged-product enrichment suggestions (P1-S3). Empty model = disabled. Attempts (2) are fixed by the contract.
    enrichment_model: str = ""
    enrichment_backoff_seconds: float = 1.0
    enrichment_backoff_cap_seconds: float = 8.0
    # Catalogue embeddings (P1-S4b). Off and provider-less by default: nothing embeds until an operator opts in.
    embedding_enabled: bool = False
    embedding_provider: str = ""
    embedding_dimensions: int = 768  # must equal the vector column width (models.relational_model.EMBEDDING_DIMENSIONS)
    embedding_index_version: str = "hnsw-cosine-m16-efc64-v1"
    # Local-only semantic search (offline local_e5). Off by default and refused outside a local ENVIRONMENT; see search/local_e5.py.
    local_semantic_search_enabled: bool = False
    local_e5_model_path: str = ""
    local_e5_model_revision: str = ""
    local_gemma_model_path: str = ""      # EmbeddingGemma 2 (local_embeddinggemma2); see search/local_gemma.py
    local_gemma_model_revision: str = ""
    embedding_max_jobs: int = 2
    embedding_job_timeout_seconds: int = 60
    embedding_max_attempts: int = 3
    embedding_lease_seconds: int = 90
    embedding_backoff_seconds: float = 30.0
    embedding_backfill_max_limit: int = 500
    # Hybrid search (P1-S4c). Bounded: K candidates per branch, rows examined while applying the hard filters.
    hybrid_lexical_k: int = Field(default=50, ge=1, le=200)
    hybrid_semantic_k: int = Field(default=50, ge=1, le=200)
    hybrid_max_scan: int = Field(default=2000, ge=1, le=5000)
    # Advisory provider model discovery; cache is fresh for 6h and serveable stale for 48h.
    llm_discovery_fresh_ttl_seconds: int = 6 * 3600
    llm_discovery_stale_ceiling_seconds: int = 48 * 3600
    llm_discovery_timeout_seconds: float = 5.0
    llm_discovery_max_attempts: int = 3
    llm_discovery_retry_after_cap_seconds: float = 2.0

    # Observability. Exporters stay off unless explicitly enabled.
    otel_enabled: bool = False
    # Optional Langfuse LLM tracing. All three must be set (env only) or nothing is sent.
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",  # an older .env may still hold keys for the retired previous database
    )


settings = settings()
