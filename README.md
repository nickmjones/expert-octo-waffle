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


---

- Present the model in the rough center of the canvas
- Surround the model with a proxy shape/rig with coordinates on which hotspots can be conveniently placed
- Allow a user to orbit the model and click anchors manually, which opens the tooltip
- Alternately allow a user to use the automated tour feature, which cycles through the anchors in turn and opens the tooltip
- The proxy must move with the model to allow the hotspots to keep their position relative to the model
- The anchors must only show on faces that are visible to the camera
- When moving the model—either via the tour or manually—hide the hotspots until the model is at rest, and quickly fade the appropriate (i.e. visible) hotspots back in
- When a user clicks or otherwise selects a hotspot—manually or via the tour—the model should be repositioned in such a way that the feature depicted by the hotspot is visible

---

https://interactivedemo.withgoogle.com/pixel-10-3d/?gl=us&hl=en-US&source_page=https%3A%2F%2Fstore.google.com%2Fproduct%2Fpixel_10%3Fhl%3Den-US