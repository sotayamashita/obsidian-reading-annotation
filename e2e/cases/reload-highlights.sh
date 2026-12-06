#!/usr/bin/env bash
# J. 再読み込み後のハイライト復元

MODE=${MODE:-source}
CASE_ID=J
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-$MODE-XXXXXX")
reset_case
open "$TEST_VAULT_URI"
open -a Obsidian
open_note 40-raw/Sample.md "$MODE"
create_annotation Sample
if [ "$MODE" = source ]; then
  HIGHLIGHTS="$HL_EDITOR"
else
  HIGHLIGHTS="$HL_PREVIEW"
fi
wait_js "$HIGHLIGHTS === 2"
obs read path=annotation/Sample.md > "$CASE_REPORT/before.md"
capture_evidence
obs plugin:reload id=obsidian-reading-annotation
wait_js '!!app.plugins.plugins["obsidian-reading-annotation"]'
wait_js "app.workspace.activeLeaf.view.file?.path === '40-raw/Sample.md' && app.workspace.activeLeaf.view.getMode() === '$MODE'"
wait_js "$HIGHLIGHTS === 2"
obs read path=annotation/Sample.md > "$CASE_REPORT/after.md"
cmp "$CASE_REPORT/before.md" "$CASE_REPORT/after.md"
no_errors

js "$HIGHLIGHTS" > "$CASE_REPORT/highlights.txt"
obs read path=annotation/Sample.md > "$CASE_REPORT/after.md"
cmp "$CASE_REPORT/before.md" "$CASE_REPORT/after.md"
capture_evidence

reset_case
