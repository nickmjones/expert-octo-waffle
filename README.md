# 3D Product Visualizer

A web-based 3D product visualizer built with Three.js and Tailwind CSS that allows users to view GLB models with interactive features.

## Features

- **3D Model Loading**: Supports GLB files with textures and materials
- **Product Style Cycling**: Switch between three different product styles
- **Interactive Controls**: Click and drag to rotate, scroll to zoom
- **Feature Anchors**: Clickable hotspots on the product that show detailed information
- **Guided Tour**: Navigate through product features with automatic camera animation
- **Responsive Design**: Works on desktop and mobile devices

## Setup

1. Place your GLB model files in the `models/` directory:
   - `models/style1.glb`
   - `models/style2.glb` 
   - `models/style3.glb`

2. Start the local server:
   ```bash
   npm start
   # or
   python3 -m http.server 8000
   ```

3. Open your browser to `http://localhost:8000`

> **Note**: A local server is required because browsers block loading local files (like GLB models) due to CORS restrictions. You cannot simply open `index.html` directly in the browser.

## Configuration

Edit the `products` array in `script.js` to customize:

- **Model paths**: Update the `url` property for each style
- **Anchor points**: Modify the `anchors` array with:
  - `name`: Feature name displayed in modal
  - `position`: 3D coordinates `{x, y, z}` relative to model
  - `description`: Detailed feature description

Example anchor configuration:
```javascript
anchors: [
    { 
        name: 'Feature Name', 
        position: { x: 1, y: 0.5, z: 0 }, 
        description: 'Feature description text.' 
    }
]
```

## Usage

1. **Style Selection**: Click style buttons in the right panel to switch products
2. **3D Navigation**: 
   - Click and drag to rotate the model
   - Scroll wheel to zoom in/out
3. **Feature Exploration**:
   - Click red pulsing anchors to view feature details
   - Use Previous/Next buttons for guided tour
4. **Tour Mode**: Automatically rotates camera to each feature point

## Browser Compatibility

- Modern browsers with WebGL support
- Chrome, Firefox, Safari, Edge (latest versions)

## Dependencies

- Three.js (r128)
- Tailwind CSS
- GLTFLoader
- OrbitControls

All dependencies are loaded via CDN in the HTML file.