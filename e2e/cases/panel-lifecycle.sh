#!/usr/bin/env bash
# E. ノート切替時の子コンポーネント数

CASE_ID=E
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open_note 40-raw/Sample.md source
create_annotation Sample
obs command id=obsidian-reading-annotation:open-annotation-panel
wait_js "$SIDEBAR === 1"
for cycle in {1..5}; do
  open_note 40-raw/Other.md source
  wait_js "$SIDEBAR === 0"
  open_note 40-raw/Sample.md source
  wait_js "$SIDEBAR === 1"
  wait_js 'app.workspace.getLeavesOfType("reading-annotation-view")[0]?.view._children?.length === 1'
done
no_errors

capture_evidence

reset_case
