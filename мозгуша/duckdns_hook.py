"""Certbot DNS challenge for the Mozgusha domain."""

import json
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DOMAIN = "raaiprosystem-mozgusha.duckdns.org"
CREDENTIAL = Path("/etc/letsencrypt/mozgusha-duckdns.token")


def main():
    if os.environ.get("CERTBOT_DOMAIN") != DOMAIN:
        raise ValueError("Unexpected domain")
    cleanup = sys.argv[1] == "cleanup"
    value = os.environ["CERTBOT_VALIDATION"]
    query = {
        "domains": DOMAIN.split(".")[0],
        "token": CREDENTIAL.read_text().strip(),
        "txt": value,
    }
    if cleanup:
        query["clear"] = "true"
    with urlopen("https://www.duckdns.org/update?" + urlencode(query), timeout=12) as result:
        if result.read().strip() != b"OK":
            raise RuntimeError("DuckDNS rejected the update")
    if cleanup:
        return
    request = Request("https://dns.google/resolve?" + urlencode({
        "name": "_acme-challenge." + DOMAIN, "type": "TXT",
    }))
    for _ in range(12):
        try:
            with urlopen(request, timeout=4) as response:
                answers = json.load(response).get("Answer", [])
            if any(answer.get("data", "").strip('"') == value for answer in answers):
                return
        except OSError:
            pass
        time.sleep(5)
    raise RuntimeError("DNS challenge did not propagate")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("DuckDNS DNS hook failed")
