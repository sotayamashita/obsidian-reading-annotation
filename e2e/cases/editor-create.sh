#!/usr/bin/env bash
# A. 注釈追加後のエディタ更新

CASE_ID=A
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open_note 40-raw/Sample.md source
wait_js "$HL_EDITOR === 0"
create_annotation Sample
wait_js "$HL_EDITOR === 2"
no_errors

capture_evidence

reset_case
