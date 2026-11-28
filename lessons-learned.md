# Bomba Fitness Gym — Lessons Learned

This file records issues encountered, root causes, and preventive measures during development. Never delete previous entries.

---

## Lesson 1: Firestore Client "Permission Denied" & Backend 500 Proxy Refusal
- **Problem**:
  1. Frontend console threw: `@firebase/firestore: Uncaught Error in snapshot listener: FirebaseError: [code=permission-denied]: Missing or insufficient permissions` on `onSnapshot(doc(firestoreDb, 'gymStats', 'live'))`.
  2. Frontend network tab showed repeated `500 (Internal Server Error)` on `:5173/api/coaches`, `:5173/api/equipment`, `:5173/api/inventory`, and `:5173/api/attendance/live`.
- **Root Cause**:
  1. Cloud Firestore projects in Firebase default to locked-down security rules (`allow read, write: if false;` or auth-only). The project's [firestore.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/firestore.rules) (which allow public read on `gymStats/live`) had not yet been published in the Firebase Console. Additionally, `onSnapshot` lacked an error callback, causing it to bubble as an uncaught exception in the browser.
  2. The Express backend server on port 5000 was either not running or had separate `.env` paths (`server/.env` vs root `.env`), causing Vite's proxy (`localhost:5173/api/... -> localhost:5000`) to return ECONNREFUSED (HTTP 500). Furthermore, a stray character `Y` was present at the end of `FIREBASE_PRIVATE_KEY` in `.env`.
- **Prevention**:
  1. Always provide an error callback in client `onSnapshot` listeners to gracefully log warnings without throwing uncaught exceptions.
  2. Update `server/src/config/env.js` to automatically fall back from `server/.env` to root `.env`, and sanitize `FIREBASE_PRIVATE_KEY` to strip any accidental trailing characters after `-----END PRIVATE KEY-----`.
  3. Automatically check and seed Cloud Firestore on server startup (`seedFirestoreIfEmpty`) so that `gymStats/live` and initial catalogs exist immediately once credentials are provided.
  4. Provide clear instructions to deploy [firestore.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/firestore.rules) in the Firebase Console.


---

## Lesson 2: Scroll-Triggered Sticky Sections Starting Invisible on Arrival & CSS `overflow-x: hidden` Breaking `position: sticky`
- **Problem**:
  1. In the initial sticky scroll reveal for `#why-bomba`, navigating to the section (via scroll or `#why-bomba` anchor) appeared empty/invisible, and CSS-tilted flat `<div>` columns did not read as genuine 3D objects ("where is the 3D Iron Plates? / I dont see them").
  2. `body { overflow-x: hidden; }` creates an implicit scroll container on `body` in modern browsers, breaking `position: sticky` on descendant sections.
- **Root Cause**:
  1. Starting scroll progress strictly at `rect.top === 0` with `opacity: 0` left the sticky viewport completely blank at the exact anchor scroll target (`t = 0`), and flat 2D DOM slabs with `rotateX` lacked real 3D geometry, lighting, and silhouette.
  2. Using `overflow-x: hidden` instead of `overflow-x: clip` alters the computed `overflow-y` behavior for sticky positioning.
- **Prevention**:
  1. Begin scroll-scrubbed timelines slightly before the sticky lock point (e.g., GSAP `ScrollTrigger` `start: 'top 38%'`) so that by the time the section pins at `top: 0` (or when jumping via anchor link), the first 3D scene has already landed in view.
  2. When the user expects literal 3D objects and choreographed props, use actual WebGL (`Three.js` meshes, lighting, `AnimationMixer`, and GSAP scrubbed timelines) rather than flat CSS-tilted `<div>` cards.
  3. Always use `overflow-x: clip` instead of `overflow-x: hidden` on `html`/`body` whenever `position: sticky` is used in the layout.

---

## Lesson 3: Disjoint Segmented Cylinders Breaking Under Deformation & Fixed World-Y Anchoring Drifting From Viewport Bottom
- **Problem**:
  1. Displacing Y positions of separate horizontal cylinder segments (`shaftSegments`) to simulate barbell whip caused visible stair-step separations ("the bar breaks weirdly"), and an offset `z` between shaft and plate sleeves detached the ends visually.
  2. Using two separate arm groups at a fixed world `y` left an empty gap above the bottom frustum edge ("floating" arms) instead of framing one connected lifter from behind.
- **Root Cause**:
  1. Translating discrete segments vertically without rotating them or sharing vertices breaks continuity; placing sleeves at `z = 0.35` while the shaft was at `z = 0` misaligned the joint.
  2. Fixed world `y` values do not track the exact camera bottom frustum plane across aspect ratios, and separate left/right arm groups lacked a connecting upper back, trapezius, neck, and head silhouette.
- **Prevention**:
  1. Deform a single subdivided `CylinderGeometry` (`posAttr.setY` with a smooth cosine-squared curve pinned to `0` at the sleeves) on the exact same `z` axis as the plate hubs.
  2. Compute `stageBottomY` directly from `camera.fov` and `camera.position.z` on resize to lock grounded figures flush to the bottom edge of the screen, and use `CapsuleGeometry` + unified anatomical torso/trap/head groups for smooth limb silhouettes.
