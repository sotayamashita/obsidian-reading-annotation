#!/usr/bin/env bash
set -e

if [[ $# -lt 2 || $# -gt 3 || "$2" == */* || "$2" != *.sh ]]; then
  echo 'Usage: bash e2e/scripts/run-case.sh REPORT CASE.sh [source|preview]' >&2
  exit 2
fi
source e2e/scripts/session.sh
REPORT=$1
test -d "$REPORT" && test -f "$REPORT/vault-path.txt" || { echo 'Run prepare_vault first.' >&2; exit 1; }
test "$(cat "$REPORT/vault-path.txt")" = "$TEST_VAULT"
test -f "$CASE_DIR/$2"
MODE=${3:-source}
if [[ "$MODE" != source && "$MODE" != preview || $# -eq 3 && "$2" != reload-highlights.sh ]]; then
  echo 'Only reload-highlights.sh takes a mode (source or preview).' >&2
  exit 2
fi
verify_vault
unset CASE_REPORT
on_exit() {
  local status=$?
  if [[ $status -ne 0 && -d "${CASE_REPORT:-}" ]]; then
    set +e
    operation_status > "$CASE_REPORT/operation-status.txt" 2>&1
    capture_evidence
  fi
  exit "$status"
}
trap on_exit EXIT
source "$CASE_DIR/$2"
