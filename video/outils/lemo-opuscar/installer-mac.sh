#!/bin/sh
# Installation de Lemo-Opuscar sur le Mac de Dr Sidibé — version figée et auditée.
# Usage, dans le Terminal :  sh installer-mac.sh
# Ce que fait le script (rien d'autre) :
#   1. vérifie / installe via Homebrew : git, Node 20+, ffmpeg 7+, uv (Python)
#   2. clone la bibliothèque dans ~/lemo-opuscar, FIGÉE sur le commit audité (pas de mise à jour automatique)
#   3. installe le plugin Claude Code (marketplace « lemolab »), auto-update laissé désactivé
#   4. installe les paquets de base + voix LOCALE (Kokoro) dans ~/lemo-opuscar/.venv et node_modules
#   5. déclare LEMO_OPUSCAR_HOME dans ~/.zshrc
# Aucune clé API, aucun envoi de données. Désinstallation : voir INSTALLATION.md.
set -e
PIN=439b98af08b04400f8fd8a8dd19cd773c0c96532          # version auditée le 05/12/2026 (setup.sh relu)
REPO=https://github.com/lemomo-ai/lemo-opuscar.git
LIB=${LEMO_OPUSCAR_HOME:-$HOME/lemo-opuscar}

say() { printf '\n\033[1m▸ %s\033[0m\n' "$1"; }

say "1/5 Outils système"
command -v brew >/dev/null || { echo "Homebrew absent : installez-le d'abord (https://brew.sh), puis relancez ce script."; exit 1; }
for f in git node ffmpeg uv; do command -v $f >/dev/null || brew install $f; done
node_major=$(node -p 'process.versions.node.split(".")[0]')
[ "$node_major" -ge 20 ] || brew upgrade node
ff_major=$(ffmpeg -version | sed -n '1s/^ffmpeg version n\{0,1\}\([0-9]*\)\..*/\1/p')
[ -z "$ff_major" ] || [ "$ff_major" -ge 7 ] || brew upgrade ffmpeg
echo "Node $(node -v) · ffmpeg $(ffmpeg -version | head -1 | cut -d' ' -f3) · uv $(uv --version | cut -d' ' -f2)"

say "2/5 Bibliothèque figée sur ${PIN%"${PIN#???????}"}"
if [ -d "$LIB/.git" ]; then
  git -C "$LIB" fetch -q origin "$PIN" 2>/dev/null || git -C "$LIB" fetch -q origin
else
  git clone -q --filter=blob:none "$REPO" "$LIB"
fi
git -C "$LIB" checkout -q "$PIN"
git -C "$LIB" config --unset lemo.managed 2>/dev/null || true    # « non géré » = setup.sh ne la met jamais à jour
echo "Bibliothèque : $LIB @ $(git -C "$LIB" rev-parse --short HEAD)"

say "3/5 Plugin Claude Code"
if command -v claude >/dev/null; then
  claude plugin marketplace add lemomo-ai/lemo-opuscar || true
  claude plugin install lemo-opuscar@lemolab || true
  echo "Laissez l'auto-update DÉSACTIVÉ : /plugin > Marketplaces > lemolab."
else
  echo "Commande « claude » introuvable : installez le plugin plus tard depuis Claude Code (voir INSTALLATION.md)."
fi

say "4/5 Paquets (base + voix locale Kokoro) — quelques minutes"
LEMO_OPUSCAR_HOME="$LIB" sh "$LIB/plugin/skills/lemo-opuscar/scripts/setup.sh" deps voice

say "5/5 Variable d'environnement"
grep -q 'LEMO_OPUSCAR_HOME' "$HOME/.zshrc" 2>/dev/null || printf '\n# Lemo-Opuscar (version figée)\nexport LEMO_OPUSCAR_HOME="%s"\n' "$LIB" >> "$HOME/.zshrc"

say "Vérification"
LEMO_OPUSCAR_HOME="$LIB" sh "$LIB/plugin/skills/lemo-opuscar/scripts/setup.sh" | tail -3
echo
echo "Terminé. Ouvrez un nouveau Terminal, puis dans Claude Code : /lemo-opuscar:lemo-opuscar"
