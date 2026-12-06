#!/usr/bin/env bash
# G. 注釈ファイルの名前変更

CASE_ID=G
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open_note 40-raw/Sample.md source
create_annotation Sample
wait_js "$HL_EDITOR === 2"
run_js 'await app.vault.rename(app.vault.getAbstractFileByPath("annotation/Sample.md"),"annotation/Moved.md");'
wait_js "$HL_EDITOR === 0"
run_js 'await app.vault.rename(app.vault.getAbstractFileByPath("annotation/Moved.md"),"annotation/Sample.md");'
wait_js "$HL_EDITOR === 2"
no_errors

capture_evidence

reset_case
