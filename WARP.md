# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

This is a React-based 3D product visualizer that displays GLB models with interactive features using Three.js, React Three Fiber, and Drei. The application allows users to switch between different product colors, take guided tours of product features, and explore interactive anchor points with tooltips.

## Development Commands

### Core Development
- `npm run dev` - Start development server (Vite)
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint with React rules

### Testing Individual Components
- No formal test framework is set up
- Test individual components by isolating them in the development server
- Use browser dev tools to test Three.js rendering and performance

## Architecture Overview

### Component Hierarchy
- **App.jsx** - Main application orchestrator managing global state (model selection, tour navigation, tooltip display, loading states)
- **Scene3D.jsx** - Core Three.js integration handling 3D rendering, model loading, camera controls, and lighting
- **AnchorPoint.jsx** - 3D-positioned interactive hotspots that follow model features
- **ColorSwatches.jsx** - Model selection UI with loading states
- **TourNavigation.jsx** - Guided tour controls (Previous/Next)
- **FeatureTooltip.jsx** - Modal-style feature information display
- **LoadingScreen.jsx** - Full-screen loading overlay with progress tracking

### Key Design Patterns

#### State Management Architecture
The app uses a centralized state management pattern where `App.jsx` orchestrates all major state:
- Model loading and switching states
- Tour navigation index (-1 = not touring, 0+ = active tour stop)
- Tooltip visibility and content
- Camera movement tracking for reset functionality

#### Three.js Integration Pattern
`Scene3D.jsx` serves as the main Three.js integration layer:
- Uses refs for Three.js objects (scene, camera, renderer, controls, model)
- Implements useEffect hooks for lifecycle management (initialization, model loading, tour navigation)
- Separates concerns: rendering logic vs. React state management

#### 3D-to-2D Positioning System
Feature anchors use world-to-screen coordinate conversion:
- 3D anchor positions are defined in `anchors.json`
- `AnchorPoint.jsx` converts 3D world positions to 2D screen coordinates
- Handles viewport changes and camera movements automatically

### Data Architecture

#### Model System
Models are stored in `/public/models/set_2/` with naming convention:
- `blue.glb`, `pink.glb`, `black.glb` (referenced in `App.jsx` models array)
- Models are centered and scaled using `centerAndScaleModel()` utility
- Scaling targets 2.5 units with 0.5 unit vertical offset for optimal camera framing

#### Anchor Point System
Anchor data structure in `/public/anchors.json`:
- **tourPoints**: Camera positions/targets for guided tours with associated feature indices
- **featurePoints**: 3D positions, surface normals, titles, and content for interactive hotspots
- The `useAnchorData` hook converts array coordinates to Three.js Vector3 objects

#### Animation System
Uses GSAP for all animations:
- Camera movements (tour navigation, feature focusing, reset)
- Model entrance animations (only on first load)
- Smooth transitions with easing curves (`power2.out`, `power2.inOut`)

### Lighting Architecture
Three-point lighting system in `addArtisticLighting()`:
- Key light: Main directional light (intensity 3.5)
- Fill light: Secondary directional light (intensity 4.0)
- Rim light: Edge lighting for depth (intensity 0.8)
- Ambient light: Overall scene illumination (intensity 0.6)

## Key Integration Points

### Model Loading Flow
1. Model URL change triggers `loadModel()` in Scene3D
2. GLTFLoader with progress tracking updates loading state
3. Model centering/scaling using `centerAndScaleModel()` utility
4. Entrance animation (first load only) or immediate display
5. `setModelInitialized(true)` enables anchor points and tour navigation

### Tour Navigation System
1. `TourNavigation` component updates `currentTourIndex` in App state
2. Scene3D `useEffect` responds to index changes
3. `animateCameraToPoint()` uses GSAP to move camera to tour point
4. Associated feature tooltip automatically displays after camera animation completes

### Camera Control Integration
- OrbitControls with damping for smooth interaction
- Camera movement detection for reset button visibility
- Automatic tooltip hiding during user camera manipulation
- Reset functionality restores original camera position/target

## File Structure Notes

- **Models**: Place GLB files in `/public/models/set_2/`
- **Anchor Data**: Edit `/public/anchors.json` for tour points and feature locations
- **Styling**: Tailwind CSS with custom Outfit font family
- **Components**: Organized by function in `/src/components/`
- **Hooks**: Custom React hooks in `/src/hooks/`
- **Utils**: Three.js utilities in `/src/utils/`

## Development Considerations

### Performance
- Pixel ratio capped at 2 for performance (`Math.min(window.devicePixelRatio, 2)`)
- Animation frames properly cleaned up in useEffect returns
- Model loading includes progress tracking for large assets

### Browser Compatibility
- Requires WebGL support
- Uses Three.js R128+ features
- Modern ES6+ JavaScript (Vite handles transpilation)

### Model Requirements
- GLB format with embedded textures
- Models should be reasonably sized for web delivery
- Coordinate system: Y-up, centered at origin before scaling
