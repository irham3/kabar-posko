# Reuse the parts

Everything here is Apache 2.0.

## Give a posko its own agentic site

One JSON file becomes a static site with a public board, a desk assistant and a bridge that other agentic sites can call. It needs no server.

1. Copy `data/posko/sukamaju.json` to `data/posko/<id>.json`. Change `id`, `code` (three letters), `kind` (such as "School"), the address, the needs and the residents.
2. Add `{ "id": "<id>", "origin": "http://localhost:8084" }` to `posko` in `config/sites.local.json`.
3. Run `npm run build`. The site is in `dist/<id>/`, and the hub lists and calls it.

The build shortens names and turns ages into ranges, so full names stay in your copy of `data/`. Keep that folder private when the data is real. The runtime allows four partner calls per message, so one hub can ask at most four posko.

The page can also serve a shelter, a clinic or a lost-and-found desk that should answer questions without handing over its list.

## Match Indonesian names in any spelling

[`sites/shared/js/name-key.js`](../sites/shared/js/name-key.js) is one file with no dependencies. It works in a browser and in Node.js.

```js
import { NameKey } from "./name-key.js";

NameKey.variants("Djoko Santoso"); // ["Djoko Santoso", "Joko Santoso"]
NameKey.keys("Djoko"); // the same keys as NameKey.keys("Joko")
```

It handles old and new spellings (Djoko and Joko, Soeharti and Suharti), the many forms of Muhammad, and titles such as Pak, Bu and Hj. Two different people can share a key, so treat a match as something to check in person.
