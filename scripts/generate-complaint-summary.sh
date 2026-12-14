#!/usr/bin/env bash
set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://localhost:3000}"
OUTPUT_DIR="${OUTPUT_DIR:-./reports}"
DATE_STAMP="$(date -u +%Y-%m-%d)"
OUTPUT_FILE="${OUTPUT_DIR}/complaint-summary-${DATE_STAMP}.md"

mkdir -p "${OUTPUT_DIR}"

RESPONSE_JSON="$(curl -fsSL "${API_BASE_URL}/api/summary")"

node -e '
  const fs = require("fs");
  const payload = JSON.parse(process.argv[1]);
  fs.writeFileSync(process.argv[2], payload.markdown + "\n", "utf8");
  console.log("Generated complaint summary:", process.argv[2]);
' "${RESPONSE_JSON}" "${OUTPUT_FILE}"
