#!/usr/bin/env bash
# Install the FTB Quests spike book into a test instance.
#   tools/quests/spike/install.sh <instance minecraft dir>
# Backs up the instance's existing config/ftbquests/quests first.
set -euo pipefail

mc="${1:?usage: $0 <instance minecraft dir>}"
src="$(cd "$(dirname "$0")" && pwd)/quests"
dst="$mc/config/ftbquests/quests"

[ -d "$mc/mods" ] || { echo "not a minecraft dir (no mods/): $mc" >&2; exit 1; }

if [ -d "$dst" ]; then
  bak="$mc/config/ftbquests/quests.spike-backup-$(date +%Y%m%d-%H%M%S)"
  mv "$dst" "$bak"
  echo "backed up existing quests to $bak"
fi

mkdir -p "$dst"
cp -r "$src"/. "$dst"/
echo "installed spike book into $dst"
