#!/usr/bin/env bash
# I. 選択テキストからの注釈保存

CASE_ID=I
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open "$TEST_VAULT_URI"
open -a Obsidian
open_note 40-raw/Sample.md source
wait_js "$HL_EDITOR === 0"
wait_js '!app.vault.getAbstractFileByPath("annotation/Sample.md")'
run_js 'app.workspace.activeLeaf.view.editor.setSelection({line:2,ch:16},{line:2,ch:19});'
test "$(js 'app.workspace.activeLeaf.view.editor.getSelection()')" = fox
obs command id=obsidian-reading-annotation:annotate
wait_js '!!document.querySelector(".modal .reading-annotation-preview")'
run_js 'const type=document.querySelector(".modal select");if(!type || type.value!=="")throw Error("Expected an empty annotation type");type.value="surprise";type.dispatchEvent(new Event("change",{bubbles:true}));'
run_js 'const button=document.querySelector(".modal .mod-cta");if(!button)throw Error("Save button missing");button.click();'
wait_js 'Array.from(document.querySelectorAll(".notice")).some(el=>el.textContent==="Annotation saved")'
wait_js '!!app.vault.getAbstractFileByPath("annotation/Sample.md")'
wait_js 'app.workspace.activeLeaf.view.file?.path === "40-raw/Sample.md" && app.workspace.activeLeaf.view.getMode() === "source"'
wait_js "$HL_EDITOR === 2"
obs read path=annotation/Sample.md > "$CASE_REPORT/annotation.md"

mise exec -- node --input-type=module - "$CASE_REPORT/annotation.md" <<'JS'
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const content = readFileSync(process.argv[2], 'utf8');
assert.match(content, /^source: "\[\[40-raw\/Sample\]\]"$/m);
assert.match(content, /^type: reading-annotation$/m);
assert.match(content, /^> fox \^ann-[a-z0-9]+$/m);
JS

no_errors

capture_evidence

reset_case
