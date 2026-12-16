from __future__ import annotations

from pathlib import Path
import json
import subprocess


BRIDGE = Path(__file__).parents[1] / "app" / "dhan_socket.cjs"


def test_bridge_rejects_invalid_stdin_without_echoing_secret():
    result = subprocess.run(
        ["node", str(BRIDGE)],
        input=b'{"client_id":"x","token":"never-echo-this-secret","security_id":"bad id"}\n',
        capture_output=True,
        check=True,
        timeout=5,
    )
    output = result.stdout.decode("utf8")
    assert json.loads(output) == {"type": "state", "state": "ERROR", "code": "invalid_config"}
    assert "never-echo-this-secret" not in output + result.stderr.decode("utf8")
