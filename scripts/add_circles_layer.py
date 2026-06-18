#!/usr/bin/env python3
"""Add the missing location-circles layer to styles.json."""
import json

with open('public/styles.json') as f:
    data = json.load(f)

layers = data['layers']
labels_idx = next(i for i, l in enumerate(layers) if l['id'] == 'location-labels')

circles_layer = {
    "id": "location-circles",
    "type": "circle",
    "source": "locations",
    "paint": {
        "circle-radius": [
            "interpolate", ["linear"], ["zoom"],
            -2, 3,
            0, 5,
            2, 8
        ],
        "circle-color": "#D4875A",
        "circle-stroke-width": 2,
        "circle-stroke-color": "#FFFFFF"
    }
}

layers.insert(labels_idx, circles_layer)

with open('public/styles.json', 'w') as f:
    json.dump(data, f, indent=2)

print("OK — Added 'location-circles' layer to styles.json")
print()
print("Updated layers:")
for l in data['layers']:
    print(f"  {l['id']:20} type={l['type']}")
