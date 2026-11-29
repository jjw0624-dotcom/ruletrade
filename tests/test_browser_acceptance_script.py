from pathlib import Path


def test_browser_acceptance_uses_an_isolated_chrome_profile() -> None:
    script = Path("scripts/check_builder_browser.mjs").read_text(encoding="utf-8")

    assert 'mkdtemp(join(tmpdir(), "ruletrade-browser-acceptance-"))' in script
    assert "`--user-data-dir=${chromeUserDataDir}`" in script
    assert "await Promise.all([stopProcess(vite), stopProcess(chrome)])" in script
    assert script.index("stopProcess(chrome)") < script.index("rm(chromeUserDataDir")
    assert "rm(chromeUserDataDir, { recursive: true, force: true })" in script
    assert "--user-data-dir=/tmp/ruletrade-browser-acceptance" not in script
