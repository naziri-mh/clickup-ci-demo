#!/usr/bin/env bash
# Creates the demo/broken branch: same code as main, but multiply() has a bug (a + b).
# Cards whose name contains [broken] are tested on this branch, so their tests fail.
set -euo pipefail
git switch main
git switch -c demo/broken
sed -i 's/return a \* b;/return a + b; \/\/ demo bug: should be a * b/' src/main/java/demo/Calculator.java
git commit -am "demo: intentional bug in multiply (red path)" --no-verify
git push -u origin demo/broken
git switch main
