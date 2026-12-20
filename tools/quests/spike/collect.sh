#!/usr/bin/env bash
# Copy the instance's quest book back into build/spike-after/ and diff it against
# the files we installed (shows what the Stargate installer and an editor save changed).
#   tools/quests/spike/collect.sh <instance minecraft dir> [label]
set -euo pipefail

mc="${1:?usage: $0 <instance minecraft dir> [label]}"
label="${2:-after}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
out="$repo/build/spike-$label"

rm -rf "$out"
mkdir -p "$out"
cp -r "$mc/config/ftbquests/quests"/. "$out"/
echo "copied to $out"

lang="$out/lang/en_us.snbt"
if [ -f "$lang" ]; then
  echo "lang file: $(wc -c <"$lang") bytes, $(grep -cE '^\s*[a-z_]+\.[0-9A-F]{16}\.' "$lang") keys"
fi

echo
echo "== diff (installed -> instance), lang file excluded, CRLF ignored =="
diff -ru --strip-trailing-cr --exclude='en_us.snbt*' --exclude=the_stargate_program.snbt --exclude=reward_tables "$here/quests" "$out" || true
echo "line endings: $(file -b "$out/chapters/gen_spike.snbt")"

echo
echo "== our lang keys in the instance file =="
grep -nE '(7166D31757E7751D|491861EE87CF2483|0000000000000001|3F14AE675943DD60|436ED97D8064BB36|738A70EDCF591791)\.' "$lang" || echo "(none found!)"
