set positional-arguments

# 利用可能なコマンドの表示
default:
    @just --list

# 依存とhkフックのインストール
setup: install-tools install-deps install-hooks

# 開発ツールのインストール
[group('all')]
install-tools:
    mise install

# 依存のインストール
[group('node')]
install-deps:
    mise exec -- pnpm install

# hkフックのインストール
[group('hooks')]
install-hooks:
    mise exec -- hk install

# 開発ビルドの監視
[group('node')]
dev *args:
    mise exec -- pnpm dev "$@"

# 本番ビルド
[group('node')]
build *args:
    mise exec -- pnpm build "$@"

# リポジトリ全体の検査
[group('all')]
check *args:
    mise exec -- hk check --all "$@"

# Nodeのlintと整形の確認
[group('node')]
check-node *args:
    mise exec -- pnpm check "$@"

# リポジトリ全体の自動修正
[group('all')]
fix *args:
    mise exec -- hk fix --all "$@"

# Nodeのlintと整形の修正
[group('node')]
fix-node *args:
    mise exec -- pnpm fix "$@"

# 型チェック
[group('node')]
typecheck *args:
    mise exec -- pnpm typecheck "$@"

# テスト
[group('all')]
test *args:
    @just test-node "$@"

# Vitestの実行
[group('node')]
test-node *args:
    mise exec -- pnpm test "$@"

# 未使用コードの検出
[group('node')]
knip *args:
    mise exec -- pnpm knip "$@"

# 重複コードの検出
[group('node')]
jscpd *args:
    mise exec -- pnpm jscpd "$@"

# ミューテーションテスト
[group('node')]
mutation *args:
    mise exec -- pnpm mutation "$@"
