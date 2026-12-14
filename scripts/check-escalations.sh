#!/usr/bin/env bash
set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://localhost:3000}"
LOG_DIR="${LOG_DIR:-./reports}"
LOG_FILE="${LOG_DIR}/escalations.log"

mkdir -p "${LOG_DIR}"

PAYLOAD="$(curl -fsSL "${API_BASE_URL}/api/escalations")"

node -e '
  const fs = require("fs");
  const data = JSON.parse(process.argv[1]);
  const logFile = process.argv[2];
  const timestamp = data.checkedAt || new Date().toISOString();

  if (!data.escalations || data.escalations.length === 0) {
    const line = `[${timestamp}] OK: 0 SLA escalations detected.\n`;
    fs.appendFileSync(logFile, line, "utf8");
    process.stdout.write(line);
    process.exit(0);
  }

  for (const item of data.escalations) {
    const line = `[${timestamp}] ESCALATION: ${item.ticketNumber} (${item.priority}) "${item.subject}" overdue by ${item.hoursOverdue}h — Officer: ${item.assignedOfficer}\n`;
    fs.appendFileSync(logFile, line, "utf8");
    process.stderr.write(line);
  }
' "${PAYLOAD}" "${LOG_FILE}"
