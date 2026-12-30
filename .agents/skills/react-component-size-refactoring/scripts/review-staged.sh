#!/usr/bin/env bash
# Read the index only. Run at the root of my-tools-react.
set -euo pipefail
git diff --cached --check
git diff --cached --stat -- src
failed=0
while IFS= read -r -d '' file; do
  lines=$(git show ":$file" | awk 'END {print NR}')
  if (( lines >= 1000 )); then
    printf 'Split %s (%s lines) before commit.\n' "$file" "$lines"
    failed=1
  fi
done < <(git diff --cached --name-only -z --diff-filter=ACMR -- '*.ts' '*.tsx')

# Print paths and reasons only. Shared primitives can legitimately contain native elements.
git diff --cached --no-color --no-ext-diff --unified=0 -- 'src/*.ts' 'src/*.tsx' 'src/*.css' |
  awk '/^\+\+\+ b\// {file=substr($0,7); next}
       /^\+/ {
         if (/<(button|input|textarea|select)([[:space:]>]|$)/) review("shared control")
         if (/(axios\.|fetch\()/) review("API client")
         if (/#[[:xdigit:]][[:xdigit:]][[:xdigit:]]|rgba?\(|hsla?\(/) review("theme token")
       }
       function review(reason) {
         if (!seen[file,reason]++) print "Review " reason " in " file
       }'
exit "$failed"
