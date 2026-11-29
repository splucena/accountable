"""Settings come from the environment and the settings file, and say what is missing (R69)."""

import pytest

from backend import config

NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


@pytest.fixture
def settings_file(tmp_path, monkeypatch):
    for name in (*NAMES, "ACCOUNTABLE_TEST"):
        monkeypatch.delenv(name, raising=False)
    path = tmp_path / "settings"
    monkeypatch.setattr(config, "ENV_FILE", path)
    return path


def test_missing_settings_are_named(settings_file):
    assert config.missing_settings() == list(NAMES)
    settings_file.write_text("SUPABASE_URL=https://x.supabase.co\n")
    assert config.missing_settings() == ["DATABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]


def test_check_settings_says_which_are_missing(settings_file):
    with pytest.raises(config.StartupError, match="DATABASE_URL, SUPABASE_URL"):
        config.check_settings()


def test_a_real_environment_variable_beats_the_file(settings_file, monkeypatch):
    settings_file.write_text("SUPABASE_URL=https://from-file.supabase.co\n")
    assert config.supabase_url() == "https://from-file.supabase.co"
    monkeypatch.setenv("SUPABASE_URL", "https://from-env.supabase.co")
    assert config.supabase_url() == "https://from-env.supabase.co"


def test_postgresql_urls_use_the_psycopg_driver(settings_file, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@host:6543/postgres")
    assert config.database_url() == "postgresql+psycopg://u:p@host:6543/postgres"
    monkeypatch.setenv("DATABASE_URL", "postgres://u:p@host:6543/postgres")
    assert config.database_url() == "postgresql+psycopg://u:p@host:6543/postgres"


def test_nothing_is_missing_when_all_three_are_set(settings_file, monkeypatch):
    for name in NAMES:
        monkeypatch.setenv(name, "x")
    assert config.missing_settings() == []
    config.check_settings()
