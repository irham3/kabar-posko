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

They share the hub's map, type and colours, so a family that follows a pin sees where it landed. The list of names is the largest thing on the page.

| Part | What it shows |
| --- | --- |
| Map tile | The same map, centred on this shelter's pin |
| List | Code, shortened name, where the person is now, and age band |
| Orange row | A possible match for the name you searched |
| Volunteer desk | Hand-over, arrivals and publishing, above the list in the volunteer view |

The type is Atkinson Hyperlegible Next, designed for low-vision readers and self-hosted.
