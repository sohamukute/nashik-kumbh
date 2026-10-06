# Nashik Kumbh Yatra 2027 — सिंहस्थ कुंभमेळा

**[▶ Live site](https://sohamukute.github.io/nashik-kumbh/kumbh.html)**

A walkable 3D simulation of the Nashik Simhastha Kumbh Mela 2027. Ten real pilgrimage sites — cel-shaded, built from OpenStreetMap geometry, running on a single day-night clock set to the first Amrit Snan (2 August 2027). Every site has real schedules, real crowd rhythms, and real architecture traced from OSM.

## Walkthrough

<!-- record a 60–90 s screen capture, upload to YouTube, then replace with:
[![Nashik Kumbh Yatra walkthrough](https://img.youtube.com/vi/VIDEO_ID/maxresdefault.jpg)](https://youtu.be/VIDEO_ID) -->

> **Video coming soon**

## Attraction Points

Ten stops — number keys `1`–`0` or press `M` for the map:

| Key | Site | Local name | What you see |
|-----|------|-----------|--------------|
| `1` | **Ramkund & Godavari Ghats** | रामकुंड · पंचवटी | Stone bathing ghat on the Godavari where Rama bathed in exile; evening aarti lamps the water |
| `2` | **Kalaram Temple** | श्री काळाराम मंदिर | Black-stone Rama idol, 84 pillars, 70 ft shikhara — site of Ambedkar's 1930 Satyagraha |
| `3` | **Sita Gufa & Panchavati** | सीता गुंफा · पंचवटी | Five ancient banyans; a cave so low you bend to enter, Shivling inside |
| `4` | **Tapovan & Sadhugram** | तपोवन · साधुग्राम | Akhara tent city at the Godavari–Kapila confluence; Shahi Yatra staging point |
| `5` | **Mela Bazaar & Seva** | मेळा बाजार · सेवा | Street stalls, anna-daan kitchens, lost-and-found — the mela as a living city |
| `6` | **Trimbakeshwar Jyotirlinga** | त्र्यंबकेश्वर | One of twelve Jyotirlingas, 18th-century black basalt temple at the foot of Brahmagiri |
| `7` | **Kushavarta Kund** | कुशावर्त तीर्थ | Sacred tank taken as the Godavari's source; Naga sadhus' Amrit Snan here |
| `8` | **Brahmagiri & Gangadwar** | ब्रह्मगिरी · गंगाद्वार | Hundred-step climb to the shrine where water trickles from rock |
| `9` | **Pandavleni Caves** | पांडवलेणी | 24 rock-cut Buddhist caves, 2nd c. BCE–2nd c. CE, on Trirashmi hill |
| `0` | **Muktidham** | मुक्तिधाम | White marble temple, all 18 Gita chapters on the walls, replicas of all 12 Jyotirlingas |

## Controls

| Key | Action |
|-----|--------|
| `W A S D` | Walk |
| `Shift` | Run |
| `Space` | Jump |
| `C` | Sit / crouch |
| `E` | Interact |
| `M` | Map |
| `1`–`0` | Teleport to site |
| `J` | Jump to next ritual event |
| `[` `]` | Step hour back / forward |
| `K` | Fast time |
| `N` | Toggle day / night |
| `I` | Site guide panel |
| `T` | Sound on / off |

## Tech Stack

| | |
|-|--|
| **Three.js r180** | WebGL2 renderer — real 3D geometry, cel-shaded with `MeshToonMaterial` and hand-authored gradient ramps |
| **Ink lines** | Screen-space second-difference of linearised depth — fires on silhouettes and creases, fades with distance |
| **Canvas2D signs** | Every plaque, signboard, and rangoli drawn at runtime — zero image assets in `src/` |
| **Procedural sky** | Sun arc from in-game clock; warm key + cool fill + hemisphere light; star field at night |
| **Crowd system** | ~500 instanced pilgrims per site, density driven by `BUSY(hour)` — peaks at Amrit Snan dawn |
| **OSM geometry** | Site layouts traced from OpenStreetMap; `tools/osm2site.py` converts OSM ways to scene primitives |
| **Shared clock** | Sky colour, lamp brightness, crowd density, priest schedules all follow one hour value |
| **Vite 6** | ES modules, `base: './'` for GitHub Pages — `npm run build` → `dist/` |

```bash
npm install
npm run dev      # dev server, port 5178
npm run build    # production build → dist/
```

## Licence

MIT — see [LICENSE](LICENSE). All geometry and textures are procedural; no third-party assets in `src/`.
