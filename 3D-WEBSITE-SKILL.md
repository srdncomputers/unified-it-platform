# 3D WEBSITE SKILL — Learned from Taste-Skill (Leonxlnx/taste-skill)
# Saved: April 2026 | For use when Rupesh asks for a 3D website

---

## CORE PHILOSOPHY (Taste-Skill Internalized)
Build $150k+ agency-level experiences. Never generate boring, generic "slop".
Output must exude haptic depth, cinematic spatial rhythm, obsessive micro-interactions, and flawless fluid motion.

---

## DIAL SETTINGS FOR 3D WEBSITES
- DESIGN_VARIANCE: 9  → Asymmetric, cinematic, artsy layouts
- MOTION_INTENSITY: 9 → Cinematic/Magic Physics, scroll-triggered 3D, GSAP
- VISUAL_DENSITY: 3   → Art Gallery mode — massive whitespace, everything feels expensive

---

## TECH STACK FOR 3D WEBSITES

### Primary 3D Engine: Three.js / WebGL
```
- Use Three.js (r128+) via CDN: https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js
- For React: import * as THREE from 'three'  (or @react-three/fiber + @react-three/drei)
- NEVER mix GSAP/ThreeJS with Framer Motion in the same component tree
- Isolate THREE.js in strict useEffect cleanup blocks
```

### Animation Engines
```
- GSAP (ScrollTrigger/Parallax): for scroll-driven 3D sequences, scrolltelling
- Three.js: for 3D canvas backgrounds, WebGL scenes, geometry animations
- Framer Motion: ONLY for UI/Bento interactions (not for 3D)
- Rule: GSAP/ThreeJS = isolated full-page or canvas. Framer Motion = UI components.
```

### Fonts (Anti-Slop)
```
BANNED: Inter, Roboto, Arial, Open Sans, Helvetica
USE: Geist, Clash Display, PP Editorial New, Plus Jakarta Sans, Cabinet Grotesk, Satoshi, Outfit
```

### Icons
```
BANNED: Lucide (standard), FontAwesome, Material Icons
USE: Phosphor Light, Remix Line, Radix Icons, clean SVG primitives
```

---

## THREE.JS PATTERNS TO IMPLEMENT

### 1. Animated 3D Background Canvas
```javascript
// Full-page canvas behind content — pointer-events-none
// Rotating geometry, particle systems, or mesh gradients
useEffect(() => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, w/h, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  containerRef.current.appendChild(renderer.domElement);

  // Cleanup is MANDATORY
  return () => {
    renderer.dispose();
    containerRef.current?.removeChild(renderer.domElement);
  };
}, []);
```

### 2. Scroll-Driven 3D (GSAP ScrollTrigger + Three.js)
```javascript
// Tie camera/mesh rotation to scroll position
gsap.to(mesh.rotation, {
  x: Math.PI * 2,
  scrollTrigger: {
    scrub: true,
    start: "top top",
    end: "bottom bottom"
  }
});
```

### 3. Floating 3D Hero Object
```javascript
// Smooth float animation on mesh
const clock = new THREE.Clock();
const animate = () => {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  mesh.rotation.y = t * 0.3;
  mesh.position.y = Math.sin(t * 0.8) * 0.2; // gentle float
  renderer.render(scene, camera);
};
animate();
```

### 4. Mouse-Reactive 3D Scene
```javascript
// Mesh or camera reacts to mouse position
window.addEventListener('mousemove', (e) => {
  const x = (e.clientX / window.innerWidth - 0.5) * 2;
  const y = -(e.clientY / window.innerHeight - 0.5) * 2;
  mesh.rotation.y = x * 0.5;
  mesh.rotation.x = y * 0.3;
});
```

### 5. Particle System (Stars / Floating Dots)
```javascript
const geometry = new THREE.BufferGeometry();
const count = 2000;
const positions = new Float32Array(count * 3);
for (let i = 0; i < count * 3; i++) {
  positions[i] = (Math.random() - 0.5) * 20;
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
const particles = new THREE.Points(geometry, new THREE.PointsMaterial({
  size: 0.02, color: 0xffffff, transparent: true, opacity: 0.6
}));
scene.add(particles);
```

### 6. Dome / Coverflow Gallery (3D carousel)
```javascript
// Position cards in 3D arc
cards.forEach((card, i) => {
  const angle = (i / cards.length) * Math.PI * 2;
  card.position.x = Math.cos(angle) * radius;
  card.position.z = Math.sin(angle) * radius;
  card.rotation.y = -angle;
});
```

---

## LAYOUT RULES FOR 3D WEBSITES

### Hero Section
- NEVER centered text over dark image (BANNED)
- Use: Left-aligned text + right-side 3D canvas object
- Background: Deepest OLED black (#050505) or warm cream (#FDFBF7)
- Use `min-h-[100dvh]` NEVER `h-screen`

### Cards & Containers
- Use "Double-Bezel" / Doppelrand nested architecture:
  - Outer shell: subtle bg + hairline border + p-1.5 + rounded-[2rem]
  - Inner core: actual content + inset shadow highlight + rounded-[calc(2rem-6px)]
- Glassmorphism: backdrop-blur-2xl + border border-white/10 + shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]
- Parallax Tilt Cards: 3D-tilting card tracking mouse coordinates

### Typography
- Display: text-4xl md:text-7xl tracking-tighter leading-none
- Eyebrow tags: rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.2em] before main headings
- NO gradient text on large headers

### Colors
- Max 1 accent color, saturation < 80%
- BANNED: Purple/blue AI aesthetic, neon gradients
- USE: Zinc/Slate neutrals + singular accents (Emerald, Electric Blue, Deep Rose)
- NO pure black (#000000) — use Zinc-950 or #050505

### Spacing
- Sections: py-24 to py-40 minimum — breathe HEAVILY
- Container: max-w-[1400px] mx-auto or max-w-7xl

---

## ANIMATIONS FOR 3D SITES

### Spring Physics (Framer Motion for UI)
```
type: "spring", stiffness: 100, damping: 20
```

### Custom Cubic Bezier (for CSS transitions)
```
transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]
```

### Entry Animations
```
translate-y-16 blur-md opacity-0 → translate-y-0 blur-0 opacity-100 over 800ms+
```

### Scroll Reveals
```
Use IntersectionObserver or Framer Motion whileInView
NEVER window.addEventListener('scroll') — causes reflows
```

### Performance Rules
- NEVER animate top/left/width/height → use transform + opacity ONLY
- backdrop-blur ONLY on fixed/sticky elements (never scrolling containers)
- Grain overlays: fixed position: fixed; inset: 0; pointer-events-none
- Isolate heavy animations in their own Client Components (React.memo)

---

## 3D WEBSITE CREATIVE ARSENAL

### Hero Concepts
- Text left, 3D floating object right (sphere, torus, abstract mesh)
- Scroll-driven camera fly-through of 3D space
- Particle field background with mouse parallax
- Curtain Reveal — hero section parts in middle on scroll

### Gallery Concepts
- Dome Gallery: panoramic 3D dome of images
- Coverflow Carousel: center focused, edges angled back in 3D
- Drag-to-Pan boundless 3D grid

### Scroll Animations
- Locomotive Scroll Sequence: video/3D frame tied to scrollbar
- Zoom Parallax: background zooms in/out on scroll
- Scroll Progress Path: SVG lines draw on scroll
- Horizontal Scroll Hijack: vertical → horizontal 3D pan

### Text Effects
- Text Scramble/Matrix decode on load
- Kinetic Typography dodging cursor
- Text Mask Reveal: big text as window to video background

### Micro-interactions
- Magnetic buttons pulling toward cursor
- Particle Explosion on CTA click
- Ripple from exact click coordinates
- Mesh Gradient Background (animated lava lamp blobs)
- Holographic Foil Cards (iridescent on hover)

---

## ANTI-SLOP CHECKLIST FOR 3D WEBSITES
- [ ] No Inter font
- [ ] No Lucide standard icons
- [ ] No 3-column equal cards
- [ ] No centered hero over dark image
- [ ] No neon glow box-shadows
- [ ] No generic "John Doe" names or "99.99%" stats
- [ ] No "Elevate", "Seamless", "Unleash" copywriting
- [ ] No pure #000000 black
- [ ] No h-screen (use min-h-[100dvh])
- [ ] Three.js in isolated useEffect with cleanup
- [ ] GSAP and Framer Motion NOT mixed in same tree
- [ ] All animations use transform/opacity only
- [ ] backdrop-blur only on fixed/sticky elements
- [ ] Mobile collapses to single column at 768px
- [ ] Sections breathe: py-24 minimum

---

## FRAMEWORK PREFERENCE FOR YOUR STACK (Rupesh)
Since projects use SvelteKit:
- Use Three.js directly with onMount/onDestroy for cleanup (equivalent to useEffect)
- For Svelte: import * as THREE from 'three' (add to package.json)
- GSAP: import gsap from 'gsap'; import ScrollTrigger from 'gsap/ScrollTrigger'
- Svelte transitions = equivalent to Framer Motion for UI components
- Three.js canvas = isolated Svelte component with onDestroy cleanup

---

## QUICK REFERENCE: WHICH LIBRARY FOR WHAT
| Effect | Library |
|---|---|
| 3D geometry, particles, WebGL | Three.js |
| Scroll-driven 3D animation | GSAP ScrollTrigger |
| UI micro-interactions, modals | Framer Motion (React) / Svelte transitions |
| Magnetic cursor, spring physics | Framer Motion useMotionValue |
| Page scroll reveals | IntersectionObserver or whileInView |
| Font loading | Google Fonts (Geist, Clash Display, Plus Jakarta Sans) |
| Image placeholders | picsum.photos/seed/{id}/800/600 (NOT Unsplash) |
