#!/usr/bin/env bash
# F. 未選択での注釈コマンド

CASE_ID=F
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open_note 40-raw/Sample.md source
run_js 'app.workspace.activeLeaf.view.editor.setCursor({line:0,ch:0});'
obs command id=obsidian-reading-annotation:annotate
wait_js 'Array.from(document.querySelectorAll(".notice")).some(el=>el.textContent==="Select text to annotate")'
no_errors

capture_evidence

reset_case
