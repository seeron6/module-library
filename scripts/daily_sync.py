#!/usr/bin/env python3
"""
daily_sync.py — Triple-Threat daily package generator.

Calls Claude, receives three new packages (logic / ui / tools),
writes them to disk, updates registry.json, then commits & pushes.

Usage:
    python scripts/daily_sync.py

Required env vars:
    ANTHROPIC_API_KEY   — your Anthropic API key
    GITHUB_TOKEN        — needed only if the remote requires auth (optional
                          when SSH keys are configured)

Optional env vars:
    DRY_RUN=1           — generate & write files but skip git commit/push
    MODEL               — Claude model ID (default: claude-sonnet-4-6)
"""

import json
import os
import sys
import textwrap
from datetime import date
from pathlib import Path

import anthropic

# ── paths ─────────────────────────────────────────────────────────────────────
REPO_ROOT = Path(__file__).parent.parent
REGISTRY_PATH = REPO_ROOT / "registry.json"

# ── config ────────────────────────────────────────────────────────────────────
MODEL = os.environ.get("MODEL", "claude-sonnet-4-6")
DRY_RUN = os.environ.get("DRY_RUN", "0") == "1"
TODAY = str(date.today())

# ── system prompt ─────────────────────────────────────────────────────────────
SYSTEM_PROMPT = textwrap.dedent("""
    You are a Lead Systems Architect building a modular TypeScript framework library.

    Every run you must generate exactly THREE production-ready packages:

    1. Package A — core_logic
       Heavy-lifting backend utility. Examples: auth strategies, payment gateways,
       rate limiters, AI/RAG pipelines, job queues, caching layers.

    2. Package B — interface
       Headless React / Next.js hook or UI component that interacts with a complex API.
       Examples: multi-step form hook, real-time notification system, infinite-scroll hook,
       drag-and-drop file uploader hook.

    3. Package C — tooling
       Developer-experience or DevOps utility. Examples: Docker Compose generator,
       Zod-to-TypeScript schema bridge, custom ESLint config, changelog generator,
       environment variable validator.

    Hard constraints:
    - TypeScript strict mode for all packages.
    - TailwindCSS allowed for UI packages (no inline styles).
    - Node.js ≥ 18 and Bun compatible.
    - Each package must be fully self-contained (its own package.json, README.md, src/).
    - A user must be able to copy one folder and run `npm install` immediately.
    - NO duplication: the existing packages are listed in the user message.
      If a concept already exists, choose the next logical alternative
      (e.g. Stripe exists → pick PayPal, Adyen, or crypto rails).

    Output format — respond ONLY with a single JSON object, no markdown fences:
    {
      "core_logic": {
        "name": "<kebab-case-name>",
        "version": "1.0.0",
        "description": "<one sentence>",
        "keywords": ["kw1", "kw2"],
        "files": {
          "package.json": "<stringified JSON>",
          "README.md": "<markdown string>",
          "tsconfig.json": "<stringified JSON>",
          "src/index.ts": "<typescript source>"
        }
      },
      "interface": { ... same shape ... },
      "tooling":   { ... same shape ... }
    }
""").strip()


def load_registry() -> dict:
    with open(REGISTRY_PATH) as f:
        return json.load(f)


def save_registry(reg: dict) -> None:
    with open(REGISTRY_PATH, "w") as f:
        json.dump(reg, f, indent=2)
        f.write("\n")


def build_user_message(registry: dict) -> str:
    existing = [
        f"- {p['name']} ({p['layer']}): {p['description']}"
        for p in registry["packages"]
    ]
    existing_block = "\n".join(existing) if existing else "  (none yet)"
    return f"Existing packages (do NOT duplicate):\n{existing_block}\n\nGenerate today's trinity."


def write_package(layer_dir: Path, pkg_name: str, files: dict[str, str]) -> None:
    pkg_dir = layer_dir / pkg_name
    for rel_path, content in files.items():
        target = pkg_dir / rel_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        print(f"  wrote {target.relative_to(REPO_ROOT)}")


def update_registry(registry: dict, layer: str, pkg: dict) -> None:
    registry["packages"].append({
        "name": pkg["name"],
        "layer": layer,
        "path": f"packages/{layer}/{pkg['name']}",
        "version": pkg["version"],
        "description": pkg["description"],
        "keywords": pkg.get("keywords", []),
        "added": TODAY,
    })
    registry["total_packages"] = len(registry["packages"])
    registry["last_updated"] = TODAY


def git_commit_and_push(new_packages: list[str]) -> None:
    import subprocess

    pkg_list = ", ".join(new_packages)
    msg = f"feat: daily trinity {TODAY} — {pkg_list}"

    def run(cmd: list[str]) -> None:
        result = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True)
        if result.returncode != 0:
            print(f"[git] WARN: {' '.join(cmd)}\n{result.stderr}", file=sys.stderr)
        else:
            print(f"[git] {' '.join(cmd)}")

    run(["git", "add", "-A"])
    run(["git", "commit", "-m", msg])
    run(["git", "push"])


def main() -> None:
    print(f"=== daily_sync — {TODAY} ===")
    registry = load_registry()
    user_msg = build_user_message(registry)

    client = anthropic.Anthropic()

    print(f"Calling Claude ({MODEL})…")
    response = client.messages.create(
        model=MODEL,
        max_tokens=8192,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_msg}],
    )

    raw = response.content[0].text.strip()

    # strip accidental markdown fences
    if raw.startswith("```"):
        raw = "\n".join(raw.split("\n")[1:])
    if raw.endswith("```"):
        raw = "\n".join(raw.split("\n")[:-1])

    try:
        trinity = json.loads(raw)
    except json.JSONDecodeError as exc:
        print(f"ERROR: Claude response is not valid JSON — {exc}", file=sys.stderr)
        print("Raw output saved to /tmp/daily_sync_raw.txt", file=sys.stderr)
        Path("/tmp/daily_sync_raw.txt").write_text(raw)
        sys.exit(1)

    layer_map = {
        "core_logic": REPO_ROOT / "packages" / "logic",
        "interface":  REPO_ROOT / "packages" / "ui",
        "tooling":    REPO_ROOT / "packages" / "tools",
    }
    registry_layer = {
        "core_logic": "logic",
        "interface":  "ui",
        "tooling":    "tools",
    }

    new_names: list[str] = []

    for key, layer_dir in layer_map.items():
        pkg = trinity[key]
        print(f"\n[{key}] {pkg['name']} v{pkg['version']}")
        write_package(layer_dir, pkg["name"], pkg["files"])
        update_registry(registry, registry_layer[key], pkg)
        new_names.append(pkg["name"])

    save_registry(registry)
    print(f"\nRegistry updated — {registry['total_packages']} total packages.")

    if DRY_RUN:
        print("\nDRY_RUN=1 — skipping git commit.")
        return

    git_commit_and_push(new_names)
    print("\nDone.")


if __name__ == "__main__":
    main()
