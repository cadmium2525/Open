# 生楽器の録音の用意

BGM と効果音・話し声を書き出し直すときだけ必要です（ゲームを動かすのには要りません）。録音はどれも CC0 1.0（自由に使ってよい）です。リポジトリには入れていません。

1つのフォルダ（`--lib` に渡すフォルダ）の中に、次の形で置きます。

| 置き場所 | 取得元 | 使うもの |
|---|---|---|
| `sgossner/vsco-2-ce` | https://github.com/sgossner/vsco-2-ce | 弦・木管・金管・打楽器・ハープ・ピアノ |
| `sgossner/vcsl` | https://github.com/sgossner/vcsl | ハープ、ダンチャイン、リコーダー、オカリナ、鍵盤打楽器、カリンバ、グラスハープ、太鼓、チェンバロ、パイプオルガン |
| `sfzinstruments/virtuosity_drums` | https://github.com/sfzinstruments/virtuosity_drums | ドラムセット（`Samples/{oh,kickmic,snaremic,room}`） |
| `freepats/spanish-classical-guitar` | https://github.com/freepats/spanish-classical-guitar | ギター |

どれも大きいので、`git clone --filter=blob:none --sparse` で必要なフォルダだけ取り出すと早く済みます。必要なファイルは `inst.mjs`（曲）と `tools/audio/oto.mjs`（効果音・声）にあります。
初めて使う録音は、頭の無音・音の高さ・大きさを自動で測り、`<録音のフォルダ>/echoria-index.json` に覚えます。
