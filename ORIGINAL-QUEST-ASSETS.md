# ORIGINAL QUEST — 3D asset notes

## External character models

The browser prototype loads these GLB models with Three.js GLTFLoader. The GLB files include embedded textures.

- **Hero — Realistic Knight**: https://mint.gg/free-3d-models/medieval-knight-character
  - License: CC0 1.0 Universal.
  - Static, unrigged mesh; approximately 19,632 triangles and three embedded textures.
- **Enemies and boss — Armored Skeleton Knight**: https://mint.gg/free-3d-models/armored-skeleton-knight
  - License: CC0 1.0 Universal.
  - Static, unrigged mesh; approximately 18,594 triangles and three embedded textures.

## Runtime behaviour

- Models are loaded from their published GLB download endpoints.
- If an external model cannot be fetched (network, CORS, or host availability), the game retains its built-in procedural character as a fallback.
- The current combat animation layer is procedural: player attack wind-up/slash effect, enemy lunge/recoil, and movement bob. The sourced GLB meshes are static and do not contain skeletal animation clips. A later animation pass should rig the characters or replace them with animated GLB assets.

## Runtime

Three.js 0.160.0 and its GLTFLoader are loaded from jsDelivr.
