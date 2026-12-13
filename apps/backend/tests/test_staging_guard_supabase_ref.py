"""Staging guard for a Supabase project, whose database is always named postgres. Hermetic: no network, no database."""
import pytest

from ingestion.staging_guard import StagingGuardError, assert_staging_database, assert_staging_run

REF = "abcdefghij0123456789"
OTHER = "zyxwvutsrq9876543210"
POOLER = f"postgresql+asyncpg://postgres.{REF}:pw@aws-0-eu-west-3.pooler.supabase.com:5432/postgres"
DIRECT = f"postgresql+asyncpg://postgres:pw@db.{REF}.supabase.co:5432/postgres"
DECLARED = {"ENVIRONMENT": "staging", "STAGING_DATABASE_REF": REF}


@pytest.mark.parametrize("url", [POOLER, DIRECT])
def test_declared_supabase_staging_project_passes(url):
    assert_staging_database(url, DECLARED)


@pytest.mark.parametrize("env", [
    {},
    {"ENVIRONMENT": "staging"},
    {"STAGING_DATABASE_REF": REF},
    {"ENVIRONMENT": "production", "STAGING_DATABASE_REF": REF},
    {"ENVIRONMENT": "development", "STAGING_DATABASE_REF": REF},
    {"ENVIRONMENT": "staging", "STAGING_DATABASE_REF": OTHER},
    {"ENVIRONMENT": "staging", "STAGING_DATABASE_REF": ""},
    {"ENVIRONMENT": "staging", "STAGING_DATABASE_REF": "bad ref!"},
])
def test_supabase_project_is_refused_without_a_matching_declaration(env):
    with pytest.raises(StagingGuardError):
        assert_staging_database(POOLER, env)


@pytest.mark.parametrize("url", [
    f"postgresql+asyncpg://postgres.{OTHER}:pw@aws-0-eu-west-3.pooler.supabase.com:5432/postgres",
    f"postgresql+asyncpg://postgres.{REF}x:pw@aws-0-eu-west-3.pooler.supabase.com:5432/postgres",
    f"postgresql+asyncpg://postgres:pw@db.{REF}.supabase.co.evil.example:5432/postgres",
    f"postgresql+asyncpg://postgres.{REF}:pw@aws-0-eu-west-3.pooler.supabase.com:5432/elegance_prod",
    "", "not a url",
])
def test_other_projects_or_prod_names_are_refused_even_when_declared(url):
    with pytest.raises(StagingGuardError):
        assert_staging_database(url, DECLARED)


def test_named_staging_databases_still_pass_without_a_declaration():
    assert_staging_database("postgresql+asyncpg://u:p@h/elegance_shawls_staging", {})


def test_error_never_echoes_the_url():
    with pytest.raises(StagingGuardError) as exc:
        assert_staging_database(POOLER.replace(REF, OTHER), DECLARED)
    assert "pw" not in str(exc.value) and OTHER not in str(exc.value)


def test_seed_guard_accepts_the_declared_project():
    assert_staging_run("RUN_STAGING_SEED", {**DECLARED, "RUN_STAGING_SEED": "true", "DATABASE_URL": POOLER})
