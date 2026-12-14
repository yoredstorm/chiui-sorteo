---
name: chihui-threejs
description: Develop and visually validate CHIHUI Sorteo's responsive Three.js / React Three Fiber stage, mascot, materials, lighting, seasonal props, GLB assets, animation and performance. Use for changes to the 3D experience.
---

# CHIHUI 3D art and engineering

## Workflow
1. Inspect the current scene and package versions before changing it. Use official version-compatible API documentation. Do not upgrade Three.js or R3F merely to match a third-party example.
2. Establish a character silhouette: compact Chihuahua, broad apple head, pointed ears, short muzzle, natural large dark eyes, four-legged or seated pose. Prefer an original artist-modeled GLB with UVs, PBR textures, skeleton and named clips (Idle, Wave, Celebrate) to layered primitives. A renderer is not a sculpting application. Do not claim a professional model exists until the asset is actually present and visually verified.
3. Model in Blender or another appropriate DCC. Export glTF 2.0 binary, +Y up, apply transforms, validate skeleton and animations. Use separate costume attachment points and seasonal props. Record source, author and redistribution license for every asset; project MIT license does not automatically license third-party assets.
4. Load GLB using GLTFLoader or a compatible R3F loader; use Suspense, cache deliberately, clone skinned skeletons safely, stop mixers and release owned resources. Keep procedural fallback if assets fail.
5. Build a soft key/fill/rim lighting rig, restrained exposure, roughness variations and contact shadows. Keep canvas alpha transparent and ensure any postprocessing preserves alpha. Avoid white clipping, emissive fur, and effects that obscure wheel labels.
6. Keep the pointer and wheel geometry consistent; do not change server-determined winner or timing for visual polish. Drive visual phase from synchronized timestamps. Theme decorations stay outside the text area.
7. Reuse meshes/materials, instance repetitive props, cap DPR, provide reduced-motion and 2D modes. Avoid allocations inside useFrame and excessive per-frame React updates. Test a small mobile landscape and portrait, plus desktop.
8. Run npm test, npm run build, and Playwright against an isolated test server. Capture screenshots for each theme in real WebGL; inspect for black rectangles, clipping, unreadable labels, unnatural anatomy, and layout overflow. A successful CI run alone does not establish visual quality.

## References (external community resources, not installed dependencies)
- https://github.com/CloudAI-X/threejs-skills — lighting, materials, animation, asset pipeline, performance
- https://github.com/emiliodominguez/threejs-skills — model inspection and optimization
- https://github.com/breakerh/threejs-react-skill — rendering and visual verification
- https://threejs.org/docs/pages/GLTFLoader.html
- https://r3f.docs.pmnd.rs/advanced/scaling-performance
