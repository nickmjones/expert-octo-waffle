# 3D Product Visualizer

A modern React-based 3D product visualizer built with Three.js, React Three Fiber, and Tailwind CSS. Features interactive 3D models with hotspot navigation, guided tours, and responsive design.

## Features

- **3D Model Rendering**: GLB model support with PBR materials and textures
- **Color Variants**: Switch between different product color variants
- **Interactive Camera**: Orbit controls with smooth camera animations
- **3D Hotspots**: Clickable 3D anchors positioned on model surfaces
- **Guided Tour**: Automated camera navigation through feature points
- **Responsive UI**: Mobile-optimized with touch controls and adaptive layouts
- **Advanced Controls**: Debug visualization, lighting controls, and camera positioning system

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

3. **Open your browser to** `http://localhost:5173`

## Project Structure

```
src/
├── components/
│   ├── Scene3D.jsx          # Main Three.js scene with React Three Fiber
│   ├── ColorSwatches.jsx    # Product color selection UI
│   ├── Hotspot3D.jsx        # 3D hotspot markers and interactions
│   ├── TourNavigation.jsx   # Guided tour controls
│   ├── FeatureTooltip.jsx   # Desktop tooltip component
│   ├── MobileNavigation.jsx # Mobile-specific UI controls
│   └── ...
├── App.jsx                  # Main application component
└── main.jsx                 # Application entry point

public/models/comped/        # Optimized GLB model files
├── black_webp_768.glb      # ~6.8MB optimized models
├── blue_webp_768.glb
└── pink_webp_768.glb
```

## Configuration

Model and hotspot configuration is handled in `src/components/Scene3D.jsx`:

- **Model variants**: Update the `models` object with paths to your GLB files
- **Hotspot positions**: Configure anchor points in the `anchors` array
- **Camera settings**: Adjust camera sphere positioning and movement parameters

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Browser Support

- Modern browsers with WebGL 2.0 support
- Chrome 56+, Firefox 51+, Safari 10+, Edge 79+

## Tech Stack

- **React 18** - UI framework
- **Vite** - Build tool and development server
- **Three.js** - 3D graphics library
- **React Three Fiber** - React renderer for Three.js
- **@react-three/drei** - Useful helpers and abstractions
- **Tailwind CSS 4** - Utility-first CSS framework
- **GSAP** - Animation library for smooth transitions
- **Lucide React** - Icon library

## Key Features Detail

### 3D Hotspot System
- True 3D hotspots positioned on model surfaces using proxy coordinates
- Billboard behavior - hotspots always face the camera
- Intelligent occlusion detection hides back-facing hotspots
- Smooth fade animations during camera movements

### Camera System
- Spherical camera positioning around model center
- Equatorial movement prevents model intersection
- Smooth SLERP interpolation for natural camera transitions
- Debug visualization with labeled camera positions

### Responsive Design
- Breakpoint detection at 768px for mobile/desktop layouts
- Touch-optimized controls for mobile devices
- Consolidated mobile navigation with reset, tour, and color controls
- High-DPI rendering optimization for mobile screens