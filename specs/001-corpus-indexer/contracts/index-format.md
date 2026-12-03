# Contract: static index files

All JSON is UTF-8 and compact. Paths are relative to the site root.

## Normalisation (the browser must match it)
1. Unicode NFD, remove combining marks, lowercase.
2. Remove possessive `'s` / `’s`.
3. Tokens are runs of `[a-z0-9]+`; positions number all tokens from 0.
4. A token's term is the token itself if it is a stopword, a listed name, shorter than 3
   characters or contains a digit; otherwise its Porter stem.
5. A term's prefix is its first two characters; a one-character term uses the character plus `_`.

## `index/meta.json`
```json
{"version":"3f9c0a1b","N":1884,"avgdl":512.4,"lengths":[512],
 "books":[{"n":1,"name":"Adi Parva","start":0,"count":236}],
 "stopwords":["a"],"names":["arjuna"],
 "shards":{"ar":"ar"},"docShardSize":4}
```
`shards` maps a prefix to the shard used by both `terms/` and `pos/`.

## `index/terms/<shard>.json`
`{"arjuna":[[0,3],[7,1]]}`; stopwords have no entry.

## `index/pos/<shard>.bin` (all integers unsigned LEB128)
```text
termCount
repeat: termBytes, term (UTF-8), blobBytes, blob
blob: docCount, repeat: docIdGap, positionCount, positionGap...
```
The first gap in each list is the value itself.

## `docs/<n>.json`
`n = floor(sectionId / docShardSize)`.
`[{"id":0,"book":1,"label":"I","title":"...","text":"..."}]`

## `index/vocab.txt`
Every non-stopword surface word, one per line, sorted.

## `index/suggest.json`
`[["arjuna",812],["arrow",340]]`, sorted by word, at most 25,000.
