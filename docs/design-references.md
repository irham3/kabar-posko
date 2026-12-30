# Design references

Ideas were taken, not layouts or assets.

## The hub

Redrawn in December 2026 after one reference.

| Reference | Taken | Changed |
| --- | --- | --- |
| [unBox shipping tracker, by Rizki](https://mx.pinterest.com/pin/344455071520411577/) | A pale map as the page, a white panel with a black tab on top of it, and one orange for the thing you look for | The map is an invented flooded district drawn by the project's own code. The parcels became questions that travel to each shelter. The answer stands on the shelter's pin, and the panel holds one field |
| [Restoring Family Links](https://familylinks.icrc.org/) | Plain words first, one clear task per screen | The task is one search field, and the answer is shown on the map and as text |

| On the map | Stands for |
| --- | --- |
| A pin with a building | One shelter, with its own website and list |
| A label that travels from the panel to a pin | The question to that one shelter |
| Orange | A possible match, and nothing else in a search |
| A white pin | "No match", "Not asked" or "No answer", always in words too |
| The blue band | The flood. Setting only |

`scripts/draw-map.mjs` draws the map from a fixed seed, so it can be made again.

## The posko pages

| Reference | Taken | Changed |
| --- | --- | --- |
| [Dribbble: topographic map website](https://dribbble.com/search/topographic-map-website) | Stacked contour layers as a surface with depth | Light card colours instead of black, and the layers are a live 3D model with posts, routes and water, not a background picture |
| [Dribbble: layered paper terrain](https://dribbble.com/search/layered-paper-terrain-3d-map) | The feel of cut paper | Modelled as a command-post maquette, lit by one sun with real shadows |
| [Protomaps](https://protomaps.com/) | A map can be the subject of the page | Ours is an invented district, drawn by the project's own code |

Each page stands in front of its own building in a 3D village. The public list hangs on the board that place would use.

| Posko | Sign | Board |
| --- | --- | --- |
| Village hall, Sukamaju | Brown wooden sign | Plywood with pinned paper slips |
| Mosque, Al-Ikhlas | Green sign with a gold edge | Chalkboard |
| School, Cibening | Red school sign | Whiteboard with marker names in two columns |

The needs hang on a tarpaulin tied by its corners. The volunteer desk has lined paper for arrivals and a manila tag for a hand-over. Without WebGL the village is left out and every word stays.

The type is Atkinson Hyperlegible Next, designed for low-vision readers, with IBM Plex Mono for board codes and hashes. Both are self-hosted.
