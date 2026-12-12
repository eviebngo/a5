#!/bin/sh
# Builds a5-submission.zip for Canvas: README, the Angular project (without node_modules/build output), and any demo video.
cd "$(dirname "$0")"
rm -f a5-submission.zip
zip -rq a5-submission.zip README.md deep-cut \
  -x 'deep-cut/node_modules/*' 'deep-cut/.angular/*' 'deep-cut/dist/*' '*.DS_Store'
for f in demo*.mp4 demo*.mov demo*.m4v; do [ -f "$f" ] && zip -q a5-submission.zip "$f" && echo "added $f"; done
echo "Created $(pwd)/a5-submission.zip ($(du -h a5-submission.zip | cut -f1))"
