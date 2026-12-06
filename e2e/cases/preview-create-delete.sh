#!/usr/bin/env bash
# B. 閲覧モードでの注釈追加・削除

CASE_ID=B
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open "$TEST_VAULT_URI"
open -a Obsidian
open_note 40-raw/Sample.md preview
wait_js 'document.hasFocus() && document.visibilityState === "visible"'
wait_js "$HL_PREVIEW === 0"
create_annotation Sample
wait_js "$HL_PREVIEW === 2"
run_js 'await app.vault.delete(app.vault.getAbstractFileByPath("annotation/Sample.md"));'
wait_js "$HL_PREVIEW === 0"
no_errors

capture_evidence

reset_case
