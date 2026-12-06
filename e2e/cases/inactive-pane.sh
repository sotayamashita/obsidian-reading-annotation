#!/usr/bin/env bash
# C. 非アクティブな分割ペインの更新

CASE_ID=C
CASE_REPORT=$(mktemp -d "$REPORT/$CASE_ID-XXXXXX")
reset_case
open_note 40-raw/Other.md source
run_js 'const leaf=app.workspace.getLeaf("split");await leaf.openFile(app.vault.getAbstractFileByPath("40-raw/Sample.md"));await leaf.setViewState({type:"markdown",state:{file:"40-raw/Sample.md",mode:"source"}});app.workspace.setActiveLeaf(leaf,{focus:true});'
wait_js 'app.workspace.activeLeaf.view.file?.path === "40-raw/Sample.md"'
create_annotation Other
wait_js 'app.workspace.getLeavesOfType("markdown").length === 2 && app.workspace.getLeavesOfType("markdown").every(l=>l.view.getMode()==="source" && l.view.containerEl.querySelectorAll(".cm-editor .reading-annotation-hl").length === (l.view.file.path==="40-raw/Other.md"?1:0))'
no_errors

capture_evidence

reset_case
