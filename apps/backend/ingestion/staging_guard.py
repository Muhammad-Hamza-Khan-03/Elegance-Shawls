"""Staging-database guard with no dependency on application settings or database modules.

``--discovery-only`` must be able to run (and refuse bad database names) before any settings
object or database module is loaded.
"""
import os
import re
from urllib.parse import urlsplit

STAGING_NAME = re.compile(r"(^|[_-])staging($|[_-])", re.I)
# A Supabase project's database is always named "postgres", so a staging project is declared instead:
# ENVIRONMENT=staging plus this variable set to the project id that the URL points at.
STAGING_DATABASE_REF_VAR = "STAGING_DATABASE_REF"
_PROJECT_REF = re.compile(r"[a-z0-9]{8,40}")


class StagingGuardError(Exception):
    pass


def database_name(url: str) -> str:
    """The database part of a connection URL (postgresql+asyncpg://user:pw@host:5432/NAME). Never raises or echoes the URL."""
    try:
        return urlsplit(url or "").path.lstrip("/").split("?")[0]
    except ValueError:
        return ""


def assert_staging(db_name: str) -> None:
    """Refuse any database that does not clearly identify itself as staging."""
    if not STAGING_NAME.search(db_name or "") or re.search("prod", db_name, re.I):
        raise StagingGuardError("Refusing to run: database name must identify a staging database")


def _declared_staging_project(url: str, environ) -> bool:
    """True only when ENVIRONMENT=staging, STAGING_DATABASE_REF is set, and the URL points at that project.

    Supabase pooler URLs carry the project id in the user name (postgres.<ref>@...pooler.supabase.com);
    direct URLs carry it in the host (db.<ref>.supabase.co). Never raises or echoes the URL.
    """
    if environ.get("ENVIRONMENT", "").strip().lower() != "staging":
        return False
    ref = environ.get(STAGING_DATABASE_REF_VAR, "").strip().lower()
    if not _PROJECT_REF.fullmatch(ref):
        return False
    try:
        parts = urlsplit(url or "")
        user, host = (parts.username or "").lower(), (parts.hostname or "").lower()
    except ValueError:
        return False
    return user.endswith("." + ref) or host == f"db.{ref}.supabase.co"


def assert_staging_database(url: str, environ=None) -> None:
    """Refuse unless the database is staging by name, or is the explicitly declared staging project."""
    environ = os.environ if environ is None else environ
    name = database_name(url)
    if not re.search("prod", name, re.I) and (STAGING_NAME.search(name) or _declared_staging_project(url, environ)):
        return
    raise StagingGuardError(
        "Refusing to run: the database must be named as staging, or ENVIRONMENT=staging and "
        f"{STAGING_DATABASE_REF_VAR} must name the project the URL points at")


def prepare_discovery_environment() -> None:
    """Guard the database name, using the ignored local .env like the settings model would.

    Discovery never reads or writes the database, so no connection is made; only the name is checked.
    """
    from dotenv import load_dotenv

    load_dotenv()  # never overrides the environment
    assert_staging_database(os.environ.get("DATABASE_URL", ""))


def assert_staging_run(optin_var: str, environ=None) -> None:
    """Seed/backfill guard: ENVIRONMENT must be exactly "staging" (unset or unknown refuses), ``optin_var`` must be "true", and the database must be a staging one."""
    environ = os.environ if environ is None else environ
    if environ.get("ENVIRONMENT", "").strip().lower() != "staging":
        raise StagingGuardError("Refusing to run: ENVIRONMENT must be explicitly set to staging")
    if environ.get(optin_var, "").strip().lower() != "true":
        raise StagingGuardError(f"Refusing to run: {optin_var}=true is required")
    assert_staging_database(environ.get("DATABASE_URL", ""), environ)
