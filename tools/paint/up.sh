#!/bin/bash
# up.sh : 試験サーバーを、止めるまで動かしておく
cd "$(dirname "$0")"; exec node server.cjs > server.log 2>&1
