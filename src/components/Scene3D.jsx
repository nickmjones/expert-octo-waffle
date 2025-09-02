import { useRef, useEffect, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import gsap from 'gsap'
import AnchorPoint from './AnchorPoint'
import Hotspot3D from './Hotspot3D'
import { centerModel } from '../utils/modelUtils'

// Camera configuration - back to working position
const CAMERA_POSITION = { x: 2.2, y: 1.2, z: 2.8 }
const CAMERA_TARGET = { x: 0, y: -0.1, z: 0 }

// Enhanced anti-aliasing configuration with mobile optimization
const getOptimalPixelRatio = () => {
  const baseRatio = window.devicePixelRatio || 1
  const screenWidth = window.innerWidth
  const screenHeight = window.innerHeight
  const isMobile = screenWidth < 768
  const isTablet = screenWidth >= 768 && screenWidth < 1024
  const isHighDPI = baseRatio > 1
  const isVeryHighDPI = baseRatio > 2
  
  console.log(`Screen: ${screenWidth}x${screenHeight}, Device pixel ratio: ${baseRatio}, isMobile: ${isMobile}, isTablet: ${isTablet}, isHighDPI: ${isHighDPI}`)
  
  // For mobile devices
  if (isMobile) {
    if (isVeryHighDPI) {
      // Very high DPI mobile (iPhone Pro, Samsung Galaxy S series, etc.)
      const ratio = Math.min(baseRatio, 3) // Cap at 3x for performance
      console.log(`Mobile very high-DPI: using pixel ratio ${ratio}`)
      return ratio
    } else if (isHighDPI) {
      // Standard high DPI mobile (most modern phones)
      const ratio = Math.min(baseRatio * 1.1, 2.5) // Slight boost for sharpness
      console.log(`Mobile high-DPI: using pixel ratio ${ratio}`)
      return ratio
    } else {
      // Low DPI mobile (older phones or Android devices)
      console.log('Mobile low-DPI: using ratio 2')
      return 2
    }
  }
  
  // For tablet devices
  if (isTablet) {
    const ratio = Math.min(baseRatio * 1.2, 2.8) // Tablets can handle slightly higher ratios
    console.log(`Tablet: using pixel ratio ${ratio}`)
    return ratio
  }
  
  // For desktop screens
  const maxRatio = 2.5 // Desktop performance cap
  const multiplier = baseRatio <= 1 ? 2 : 1.25
  const ratio = Math.min(baseRatio * multiplier, maxRatio)
  console.log(`Desktop: using pixel ratio ${ratio}`)
  return ratio
}

// Create a proxy box that shadows the model exactly
const createProxyBoxSystem = (model) => {
  // Get model's local bounding box (at current state - could be scaled)
  const box = new THREE.Box3().setFromObject(model)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  
  // Create an actual 3D proxy box that will transform with the model
  const proxyGeometry = new THREE.BoxGeometry(size.x, size.y, size.z)
  const proxyMesh = new THREE.Mesh(proxyGeometry, new THREE.MeshBasicMaterial({ visible: false }))
  
  // Position proxy at model's center
  proxyMesh.position.copy(center)
  
  // Add proxy as child of model so it transforms with model automatically
  model.add(proxyMesh)
  
  const getGridPosition = (gridX, gridY, gridZ) => {
    // Calculate position on proxy mesh surface
    const divisions = { x: 6, y: 4, z: 4 }
    const localX = -size.x/2 + (gridX / (divisions.x - 1)) * size.x
    const localY = -size.y/2 + (gridY / (divisions.y - 1)) * size.y  
    const localZ = -size.z/2 + (gridZ / (divisions.z - 1)) * size.z
    
    // Create position relative to proxy mesh center
    const localPos = new THREE.Vector3(localX, localY, localZ)
    localPos.add(center) // Add proxy mesh's local center offset
    
    return localPos
  }
  
  const getGridNormal = (gridX, gridY, gridZ) => {
    const divisions = { x: 6, y: 4, z: 4 }
    if (gridX === 0) return new THREE.Vector3(-1, 0, 0) // Left face
    if (gridX === divisions.x - 1) return new THREE.Vector3(1, 0, 0)  // Right face
    if (gridY === 0) return new THREE.Vector3(0, -1, 0) // Bottom face
    if (gridY === divisions.y - 1) return new THREE.Vector3(0, 1, 0)  // Top face
    if (gridZ === 0) return new THREE.Vector3(0, 0, -1) // Front face
    if (gridZ === divisions.z - 1) return new THREE.Vector3(0, 0, 1)  // Back face
    return new THREE.Vector3(0, 1, 0) // Default to top
  }
  
  return { getGridPosition, getGridNormal, box, proxyMesh }
}

// Create visual grid overlay
const createGridVisualization = (model) => {
  const proxySystem = model.userData.proxyBoxSystem
  if (!proxySystem) {
    console.error('No proxy box system found on model')
    return new THREE.Group()
  }
  
  const gridGroup = new THREE.Group()
  
  // Get current model bounds (which are scaled/positioned)
  const currentBox = new THREE.Box3().setFromObject(model)
  const currentSize = currentBox.getSize(new THREE.Vector3())
  const currentCenter = currentBox.getCenter(new THREE.Vector3())
  
  // Create wireframe box for the current bounds
  const boxGeometry = new THREE.BoxGeometry(currentSize.x, currentSize.y, currentSize.z)
  const boxWireframe = new THREE.WireframeGeometry(boxGeometry)
  const boxMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.3 })
  const boxLines = new THREE.LineSegments(boxWireframe, boxMaterial)
  boxLines.position.copy(currentCenter)
  gridGroup.add(boxLines)
  
  // Create points at each grid vertex using the same calculation as anchors
  const pointGeometry = new THREE.SphereGeometry(0.03, 8, 6) // Much smaller spheres
  const pointMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 })
  
  // Create a full 6×4×4 grid of vertices
  const divisions = { x: 6, y: 4, z: 4 }
  
  for (let x = 0; x < divisions.x; x++) {
    for (let y = 0; y < divisions.y; y++) {
      for (let z = 0; z < divisions.z; z++) {
        // Use the same calculation as AnchorPoint.jsx
        const worldX = currentCenter.x - currentSize.x/2 + (x / (divisions.x - 1)) * currentSize.x
        const worldY = currentCenter.y - currentSize.y/2 + (y / (divisions.y - 1)) * currentSize.y
        const worldZ = currentCenter.z - currentSize.z/2 + (z / (divisions.z - 1)) * currentSize.z
        
        const point = new THREE.Mesh(pointGeometry, pointMaterial)
        point.position.set(worldX, worldY, worldZ)
        point.userData = { gridCoord: [x, y, z] }
        gridGroup.add(point)
        
        
        // Add coordinate labels for outer face vertices only
        const isOnOuterFace = (
          x === 0 || x === (divisions.x - 1) ||  // Left or right face
          y === 0 || y === (divisions.y - 1) ||  // Bottom or top face  
          z === 0 || z === (divisions.z - 1)     // Front or back face
        )
        
        if (isOnOuterFace) {
          // Create text sprite for coordinate label
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          canvas.width = 64
          canvas.height = 32
          
          context.font = '14px Arial'
          context.fillStyle = 'white'
          context.fillRect(0, 0, canvas.width, canvas.height)
          context.fillStyle = 'black'
          context.textAlign = 'center'
          context.fillText(`[${x},${y},${z}]`, 32, 20)
          
          const texture = new THREE.CanvasTexture(canvas)
          const spriteMaterial = new THREE.SpriteMaterial({ map: texture })
          const sprite = new THREE.Sprite(spriteMaterial)
          sprite.position.set(worldX, worldY + 0.15, worldZ) // Offset slightly above vertex
          sprite.scale.set(0.2, 0.1, 1) // Small text size
          gridGroup.add(sprite)
        }
      }
    }
  }
  
  return gridGroup
}

const configureRendererForQuality = (renderer) => {
  // Enable additional quality settings
  renderer.capabilities.precision = 'highp'
  renderer.capabilities.logarithmicDepthBuffer = false
  
  // Optimize for quality over performance
  renderer.getContext().getExtension('OES_standard_derivatives')
  renderer.getContext().getExtension('EXT_shader_texture_lod')
  
  return renderer
}

// Model cache for preloading with simple memory management
const modelCache = new Map()

// Configure GLTF loader with Draco support
const loader = new GLTFLoader()
const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/')
dracoLoader.setDecoderConfig({ type: 'js' })
loader.setDRACOLoader(dracoLoader)

const disposeModel = (model) => {
  if (!model) return
  
  model.traverse((child) => {
    if (child.isMesh) {
      // Dispose geometry
      if (child.geometry) {
        child.geometry.dispose()
      }
      
      // Dispose materials
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(material => {
            disposeMaterial(material)
          })
        } else {
          disposeMaterial(child.material)
        }
      }
    }
  })
}

const disposeMaterial = (material) => {
  if (!material) return
  
  // Dispose textures
  Object.keys(material).forEach(key => {
    const value = material[key]
    if (value && value.isTexture) {
      value.dispose()
    }
  })
  
  material.dispose()
}

const preloadModel = async (modelUrl) => {
  if (modelCache.has(modelUrl)) {
    return modelCache.get(modelUrl)
  }
  
  try {
    const gltf = await new Promise((resolve, reject) => {
      loader.load(modelUrl, resolve, undefined, reject)
    })
    
    // Clone the scene to avoid issues with multiple instances
    const clonedScene = gltf.scene.clone()
    modelCache.set(modelUrl, clonedScene)
    console.log(`Preloaded model: ${modelUrl.split('/').pop()}`)
    return clonedScene
  } catch (error) {
    console.error(`Failed to preload model: ${modelUrl}`, error)
    return null
  }
}

const preloadAllModels = async (modelUrls, currentModelUrl) => {
  // Preload other models in the background (skip the current one)
  const modelsToPreload = modelUrls.filter(url => url !== currentModelUrl)
  
  for (const modelUrl of modelsToPreload) {
    // Add small delay between preloads to avoid blocking
    await new Promise(resolve => setTimeout(resolve, 100))
    preloadModel(modelUrl)
  }
}


const Scene3D = ({ 
  modelPath, 
  tourPoints, 
  featurePoints, 
  currentTourIndex, 
  onModelLoaded, 
  onAnchorClick,
  onSceneClick,
  onCameraChange,
  onLoadingProgress,
  onLoadingStart,
  allModelPaths = [], // Add prop for all model paths for preloading
  debugMode = false
}) => {
  const canvasRef = useRef()
  const sceneRef = useRef()
  const rendererRef = useRef()
  const cameraRef = useRef()
  const controlsRef = useRef()
  const modelRef = useRef()
  const [modelInitialized, setModelInitialized] = useState(false)
  const [isModelSwitching, setIsModelSwitching] = useState(false)
  const [showDebugSphere, setShowDebugSphere] = useState(false)
  const [showLights, setShowLights] = useState(false)
  const [lightIntensities, setLightIntensities] = useState(LIGHTING_DEFAULTS)

  // Debug data flow
  useEffect(() => {
    console.log('=== SCENE3D DATA DEBUG ===')
    console.log('Tour points:', tourPoints)
    console.log('Feature points:', featurePoints)
    console.log('Current tour index:', currentTourIndex)
  }, [tourPoints, featurePoints, currentTourIndex])
  const [isRotating, setIsRotating] = useState(false)
  const [isFirstLoad, setIsFirstLoad] = useState(true)
  const [hasBeenTouched, setHasBeenTouched] = useState(false)
  const [showGrid, setShowGrid] = useState(false)
  const [isModelMoving, setIsModelMoving] = useState(false)
  const [cameraSphere, setCameraSphere] = useState(null)
  const [debugSphere, setDebugSphere] = useState(null)
  const [lightVisualization, setLightVisualization] = useState(null)
  const [codeSnippetModal, setCodeSnippetModal] = useState(null)
  const animationFrameRef = useRef()
  const gridGroupRef = useRef()
  const lightsRef = useRef()
  const initialCameraPosition = useRef(new THREE.Vector3(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z))
  const initialCameraTarget = useRef(new THREE.Vector3(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z))

  // Add keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      console.log('Key pressed:', event.key, 'Target:', event.target.tagName)
      
      // Ignore keypresses when user is typing in input fields
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        console.log('Ignoring key press in input field')
        return
      }
      
      if (debugMode && event.key === 'd') {
        console.log('🎯 Debug mode activated via D key - click on model to find coordinates')
      }
      
      if (event.key === 'g' || event.key === 'G') {
        console.log('Toggling grid visualization')
        setShowGrid(prev => !prev)
      }
      
      if (event.key === 's' || event.key === 'S') {
        console.log('Toggling debug sphere')
        setShowDebugSphere(prev => !prev)
      }
      
      if (event.key === 'l' || event.key === 'L') {
        console.log('Toggling light visualization')
        setShowLights(prev => !prev)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [debugMode])

  // Initialize Three.js scene
  useEffect(() => {
    if (!canvasRef.current) return

    const scene = new THREE.Scene()
    scene.background = null
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000)
    camera.position.set(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ 
      canvas: canvasRef.current, 
      antialias: true, 
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    })
    renderer.setSize(window.innerWidth, window.innerHeight)
    
    // Enhanced sampling - use optimal pixel ratio for better quality
    renderer.setPixelRatio(getOptimalPixelRatio())
    
    // Apply quality enhancements
    configureRendererForQuality(renderer)
    
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    
    // Additional sampling improvements
    renderer.shadowMap.enabled = true // Disable shadows for better performance with higher sampling
    renderer.sortObjects = true // Enable object sorting for better transparency handling
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.screenSpacePanning = false
    controlsRef.current = controls

    // Add lighting with current intensities
    const lights = addArtisticLighting(scene, lightIntensities)
    lightsRef.current = lights

    // Handle window resize with enhanced pixel ratio management
    const handleResize = () => {
      const newAspectRatio = window.innerWidth / window.innerHeight
      camera.aspect = newAspectRatio
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
      
      // Recalculate and update optimal pixel ratio for new screen size
      const newPixelRatio = getOptimalPixelRatio()
      console.log(`Resize event: updating pixel ratio to ${newPixelRatio} for screen ${window.innerWidth}x${window.innerHeight}`)
      renderer.setPixelRatio(newPixelRatio)
      
      // Force a render after resize to apply new pixel ratio immediately
      if (sceneRef.current && cameraRef.current) {
        renderer.render(sceneRef.current, cameraRef.current)
      }
    }

    // Handle orientation changes on mobile devices
    const handleOrientationChange = () => {
      // Small delay to ensure window dimensions are updated after orientation change
      setTimeout(() => {
        handleResize()
      }, 100)
    }

    window.addEventListener('resize', handleResize)
    window.addEventListener('orientationchange', handleOrientationChange)

    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('orientationchange', handleOrientationChange)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
      
      // Proper cleanup to prevent memory leaks
      if (modelRef.current) {
        disposeModel(modelRef.current)
      }
      
      controls.dispose()
      renderer.dispose()
      
      // Clear the cache on unmount to free memory
      modelCache.clear()
    }
  }, [])

  // Handle model loading
  useEffect(() => {
    if (!modelPath || !sceneRef.current) return

    loadModel(modelPath)
  }, [modelPath])

  // Handle tour navigation
  useEffect(() => {
    if (!modelInitialized || !tourPoints.length || !controlsRef.current || !cameraRef.current) return
    if (currentTourIndex < 0) return // Don't navigate if no valid tour index

    const tourPoint = tourPoints[currentTourIndex]
    if (tourPoint) {
      animateCameraToPoint(tourPoint)
    }
  }, [currentTourIndex, modelInitialized, tourPoints])

  // Handle grid visibility
  useEffect(() => {
    if (!modelRef.current || !sceneRef.current) return

    if (showGrid) {
      // Create and add grid visualization
      if (!gridGroupRef.current) {
        gridGroupRef.current = createGridVisualization(modelRef.current)
      }
      sceneRef.current.add(gridGroupRef.current)
    } else {
      // Remove grid visualization
      if (gridGroupRef.current) {
        sceneRef.current.remove(gridGroupRef.current)
      }
    }
  }, [showGrid, modelInitialized])

  // Handle debug sphere visibility
  useEffect(() => {
    if (!sceneRef.current) return

    if (showDebugSphere) {
      if (!debugSphere) {
        const sphere = createDebugCameraSphere()
        setDebugSphere(sphere)
      }
    } else {
      if (debugSphere) {
        sceneRef.current.remove(debugSphere)
        setDebugSphere(null)
      }
    }
  }, [showDebugSphere, modelInitialized])

  // Handle light visualization
  useEffect(() => {
    if (!sceneRef.current) return

    if (showLights) {
      if (!lightVisualization) {
        const lights = createLightVisualization(sceneRef.current)
        setLightVisualization(lights)
      }
    } else {
      if (lightVisualization) {
        sceneRef.current.remove(lightVisualization)
        setLightVisualization(null)
      }
    }
  }, [showLights, modelInitialized])


  // Update light intensities when they change
  useEffect(() => {
    if (lightsRef.current) {
      const lights = lightsRef.current
      lights.keyLight.intensity = lightIntensities.key
      lights.fillLight.intensity = lightIntensities.fill
      lights.rightFillLight.intensity = lightIntensities.rightFill
      lights.bottomLight.intensity = lightIntensities.bottom
      lights.rimLight.intensity = lightIntensities.rim
      lights.ambientLight.intensity = lightIntensities.ambient
    }
  }, [lightIntensities])

  // Set up orbit controls events
  useEffect(() => {
    if (!controlsRef.current) return

    const controls = controlsRef.current


    const handleControlStart = () => {
      setIsRotating(true)
      setIsModelMoving(true)
      setHasBeenTouched(true)
      // Hide tooltip immediately when user starts manipulating
      if (onSceneClick) {
        onSceneClick()
      }
    }

    const handleControlEnd = () => {
      setIsRotating(false)
      // Add small delay before stopping movement for smooth fade-in
      setTimeout(() => {
        setIsModelMoving(false)
      }, 300)
    }

    const handleControlChange = () => {
      // Update camera info when controls change
      if (onCameraChange) {
        onCameraChange({ hasMoved: hasBeenTouched, resetView: resetCameraView })
      }
    }

    controls.addEventListener('start', handleControlStart)
    controls.addEventListener('end', handleControlEnd)
    controls.addEventListener('change', handleControlChange)

    return () => {
      controls.removeEventListener('start', handleControlStart)
      controls.removeEventListener('end', handleControlEnd)
      controls.removeEventListener('change', handleControlChange)
    }
  }, [hasBeenTouched]) // Remove function deps to prevent infinite loop

  const loadModel = async (modelUrl) => {
    // Hide hotspots during model switching
    setIsModelSwitching(true)
    
    // Notify that loading has started (for swatch animation)
    if (onLoadingStart) {
      onLoadingStart()
    }
    
    try {
      let model
      
      // Check if model is already cached
      if (modelCache.has(modelUrl)) {
        console.log(`Using cached model: ${modelUrl.split('/').pop()}`)
        model = modelCache.get(modelUrl).clone() // Clone to avoid shared references
        
        // Report instant loading for cached models
        if (onLoadingProgress) {
          onLoadingProgress({
            loaded: 100,
            total: 100,
            currentAsset: 'Loading from cache...'
          })
        }
      } else {
        // Load model fresh with progress tracking
        if (onLoadingProgress) {
          onLoadingProgress({
            loaded: 0,
            total: 100,
            currentAsset: `Loading ${modelUrl.split('/').pop()}...`
          })
        }
        
        const startTime = performance.now()
        const gltf = await new Promise((resolve, reject) => {
          loader.load(
            modelUrl, 
            (gltf) => {
              const loadTime = performance.now() - startTime
              const fileName = modelUrl.split('/').pop()
              const isDraco = fileName.includes('webp') || fileName.includes('draco')
              console.log(`${isDraco ? '🗜️ Compressed' : '📦 Original'} model "${fileName}" loaded in ${loadTime.toFixed(0)}ms`)
              resolve(gltf)
            }, 
            (progress) => {
              // Track download progress
              if (progress.lengthComputable && onLoadingProgress) {
                const percentComplete = (progress.loaded / progress.total) * 100
                const fileSize = (progress.total / 1024 / 1024).toFixed(1) + 'MB'
                onLoadingProgress({
                  loaded: percentComplete,
                  total: 100,
                  currentAsset: `Loading ${modelUrl.split('/').pop()} (${fileSize})... ${Math.round(percentComplete)}%`
                })
              }
            }, 
            reject
          )
        })
        
        model = gltf.scene.clone()
        // Cache the model for future use
        modelCache.set(modelUrl, gltf.scene.clone())
      }

      // Properly dispose of existing model before removing
      if (modelRef.current) {
        disposeModel(modelRef.current)
        sceneRef.current.remove(modelRef.current)
      }

      // Clear grid when switching models
      if (gridGroupRef.current) {
        sceneRef.current.remove(gridGroupRef.current)
        gridGroupRef.current = null
      }

      modelRef.current = model
      
      // Create proxy box system IMMEDIATELY - before any transformations
      const proxyBoxSystem = createProxyBoxSystem(model)
      model.userData.proxyBoxSystem = proxyBoxSystem
      
      // Then apply scaling/positioning  
      const finalScale = centerModel(model)
      
      sceneRef.current.add(model)
      
      // Report loading complete
      if (onLoadingProgress) {
        onLoadingProgress({
          loaded: 100,
          total: 100,
          currentAsset: 'Model loaded! Initializing 3D scene...'
        })
      }

      // Only animate entrance for first load
      if (isFirstLoad) {
        // Set up for entrance animation
        model.scale.setScalar(finalScale * 0.92)
        model.userData.targetScale = finalScale

        // Animate entrance
        setTimeout(() => {
          gsap.to(model.scale, {
            x: finalScale,
            y: finalScale,
            z: finalScale,
            duration: 0.8,
            ease: "power2.out",
            onComplete: () => {
              // Animation complete - proxy already created and is transforming with model
              console.log('Model entrance animation complete')
            }
          })

          setTimeout(() => {
            setModelInitialized(true)
            setIsFirstLoad(false)
            setIsModelSwitching(false) // Show hotspots when model is ready
            onModelLoaded()
            
            // Start preloading other models after first load completes
            if (allModelPaths.length > 1) {
              preloadAllModels(allModelPaths, modelUrl)
            }
          }, 200)
        }, 300)
      } else {
        // Subsequent loads: no animation - proxy already created and ready
        setModelInitialized(true)
        setIsModelSwitching(false) // Show hotspots when model is ready
        onModelLoaded()
        
        // Simulate the effect of clicking the model to update hotspots
        setTimeout(() => {
          if (controlsRef.current) {
            // Trigger the same sequence that happens when you click the model
            controlsRef.current.dispatchEvent({ type: 'start' })
            setTimeout(() => {
              controlsRef.current.dispatchEvent({ type: 'change' })
              setTimeout(() => {
                controlsRef.current.dispatchEvent({ type: 'end' })
              }, 50)
            }, 50)
          }
        }, 100)
      }

    } catch (error) {
      console.error('Failed to load model:', error)
      setIsModelSwitching(false) // Show hotspots on error
    }
  }

  const animateCameraToPoint = (point) => {
    console.log('=== TOUR NAVIGATION ===')
    console.log('Tour point:', point)
    
    // Simply focus on the associated feature point using grid-based positioning
    if (point.featureIndex !== undefined && featurePoints[point.featureIndex]) {
      const featurePoint = featurePoints[point.featureIndex]
      console.log('Focusing on feature point:', featurePoint)
      console.log('Grid coordinates:', featurePoint.grid)
      
      // Use the same positioning system as manual clicks
      focusOnFeaturePoint(featurePoint)
    } else {
      console.warn('Tour point has no valid featureIndex or feature point not found')
    }
  }

  // Camera sphere positioning system - aligned with actual hotspot positions
  const calculateOptimalViewForHotspot = (featurePoint) => {
    if (!featurePoint.grid || !modelRef.current) {
      return {
        cameraPos: new THREE.Vector3(2.2, 1.2, 2.8),
        cameraTarget: new THREE.Vector3(0, 0, 0),
        modelRotation: new THREE.Vector3(0, 0, 0)
      }
    }

    const model = modelRef.current
    const proxySystem = model.userData.proxyBoxSystem
    
    if (!proxySystem) {
      console.warn('No proxy system found for camera positioning')
      return {
        cameraPos: new THREE.Vector3(2.2, 1.2, 2.8),
        cameraTarget: new THREE.Vector3(0, 0, 0),
        modelRotation: new THREE.Vector3(0, 0, 0)
      }
    }

    const [gridX, gridY, gridZ] = featurePoint.grid
    console.log(`=== CAMERA SPHERE POSITIONING ===`)
    console.log(`Grid [${gridX}, ${gridY}, ${gridZ}]`)
    
    // Get the actual 3D position of the hotspot on the model
    const hotspotLocalPos = proxySystem.getGridPosition(gridX, gridY, gridZ)
    const hotspotWorldPos = hotspotLocalPos.clone()
    model.localToWorld(hotspotWorldPos)
    
    console.log(`Hotspot world position: [${hotspotWorldPos.x.toFixed(2)}, ${hotspotWorldPos.y.toFixed(2)}, ${hotspotWorldPos.z.toFixed(2)}]`)
    
    // Calculate direction from model center to hotspot
    const modelCenter = new THREE.Vector3(0, 0, 0)
    const directionToHotspot = new THREE.Vector3().subVectors(hotspotWorldPos, modelCenter).normalize()
    
    // Special camera positioning for specific hotspots
    if (gridX === 3 && gridY === 2 && gridZ === 2) {
      console.log('Applying FRONT camera position for [3,2,2]')
      // Set camera to FRONT position (0, 0, sphereRadius)
      directionToHotspot.set(0, 0, 1) // Point straight forward
    } else if (gridX === 3 && gridY === 2 && gridZ === 3) {
      console.log('Applying N-FRONT camera position for [3,2,3]')
      // Use the N-FRONT position from debug sphere - north of FRONT vertex
      directionToHotspot.set(0, 0.3, 0.95).normalize()
    }
    
    // Camera sphere radius - safe distance from model
    const sphereRadius = 3.5
    
    // Position camera on sphere surface in direction of hotspot
    const cameraPos = directionToHotspot.multiplyScalar(sphereRadius)
    
    console.log(`Camera direction: [${directionToHotspot.x.toFixed(2)}, ${directionToHotspot.y.toFixed(2)}, ${directionToHotspot.z.toFixed(2)}]`)
    console.log(`Camera position: [${cameraPos.x.toFixed(2)}, ${cameraPos.y.toFixed(2)}, ${cameraPos.z.toFixed(2)}]`)
    
    return {
      cameraPos: cameraPos,
      cameraTarget: modelCenter.clone(), // Keep orbit center at model center, not hotspot
      modelRotation: new THREE.Vector3(0, 0, 0) // No model rotation needed
    }
  }

  // Helper function to calculate where a hotspot appears on screen
  const calculateHotspotScreenPosition = (featurePoint) => {
    if (!modelRef.current || !cameraRef.current || !featurePoint.grid) {
      // Return center screen as fallback
      return {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2
      }
    }

    const model = modelRef.current
    const camera = cameraRef.current
    const proxySystem = model.userData.proxyBoxSystem

    if (!proxySystem) {
      return {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2
      }
    }

    // Get 3D position of hotspot
    const localPosition = proxySystem.getGridPosition(featurePoint.grid[0], featurePoint.grid[1], featurePoint.grid[2])
    
    // Convert to world position
    const worldPosition = localPosition.clone()
    model.localToWorld(worldPosition)
    
    // Project to screen coordinates
    const vector = worldPosition.clone()
    vector.project(camera)
    
    return {
      x: (vector.x * 0.5 + 0.5) * window.innerWidth,
      y: (-vector.y * 0.5 + 0.5) * window.innerHeight
    }
  }

  const focusOnFeaturePoint = (featurePoint) => {
    if (!controlsRef.current || !cameraRef.current || !modelRef.current) {
      console.error('Missing references for hotspot focus')
      return
    }
    
    const controls = controlsRef.current
    const camera = cameraRef.current
    const model = modelRef.current

    controls.enabled = false
    setIsModelMoving(true)

    // Calculate optimal camera position based on hotspot location
    const optimalCameraSetup = calculateOptimalViewForHotspot(featurePoint)
    
    // Check if we're already close to the optimal position for small adjustment
    const currentDistance = camera.position.distanceTo(optimalCameraSetup.cameraPos)
    const currentTargetDistance = controls.target.distanceTo(optimalCameraSetup.cameraTarget)
    
    // If we're already close (within 1 unit), make small adjustment
    const shouldMakeSmallAdjustment = currentDistance < 1.0 && currentTargetDistance < 0.5
    
    console.log('=== FOCUSING ON HOTSPOT ===')
    console.log('Hotspot grid:', featurePoint.grid)
    console.log('Target camera position:', optimalCameraSetup.cameraPos)
    console.log('Current distance from target:', currentDistance.toFixed(2))
    console.log('Small adjustment mode:', shouldMakeSmallAdjustment)
    
    try {
      // Adjust animation duration based on movement size
      const duration = shouldMakeSmallAdjustment ? 0.8 : 1.5
      const easing = shouldMakeSmallAdjustment ? "power2.out" : "power2.inOut"
      
      // If making small adjustment, interpolate between current and target positions
      let targetCameraPos = optimalCameraSetup.cameraPos
      let targetCameraTarget = optimalCameraSetup.cameraTarget
      let targetModelRotation = optimalCameraSetup.modelRotation
      
      if (shouldMakeSmallAdjustment) {
        // Move only 30% of the way to optimal position for subtle adjustment
        targetCameraPos = camera.position.clone().lerp(optimalCameraSetup.cameraPos, 0.3)
        targetCameraTarget = controls.target.clone().lerp(optimalCameraSetup.cameraTarget, 0.3)
        targetModelRotation = model.rotation.clone()
        targetModelRotation.x = model.rotation.x + (optimalCameraSetup.modelRotation.x - model.rotation.x) * 0.3
        targetModelRotation.y = model.rotation.y + (optimalCameraSetup.modelRotation.y - model.rotation.y) * 0.3
      }

      // Animate model rotation
      gsap.to(model.rotation, {
        x: targetModelRotation.x,
        y: targetModelRotation.y,
        z: targetModelRotation.z,
        duration: duration,
        ease: easing
      })

      // Animate camera position using spherical interpolation to avoid going through model
      const startPos = camera.position.clone()
      const endPos = targetCameraPos.clone()
      
      // Ensure both positions are on the same sphere radius
      const sphereRadius = startPos.length()
      endPos.normalize().multiplyScalar(sphereRadius)
      
      gsap.to({ progress: 0 }, {
        progress: 1,
        duration: duration,
        ease: easing,
        onUpdate: function() {
          // Use spherical linear interpolation (SLERP) for smooth arc movement
          const progress = this.targets()[0].progress
          
          // Convert to unit vectors for SLERP
          const startDir = startPos.clone().normalize()
          const endDir = endPos.clone().normalize()
          
          // Calculate the angle between vectors
          const dot = startDir.dot(endDir)
          const angle = Math.acos(Math.max(-1, Math.min(1, dot)))
          
          // Handle case where vectors are very close (avoid division by zero)
          if (angle < 0.01) {
            camera.position.lerpVectors(startPos, endPos, progress)
          } else {
            // Spherical interpolation
            const sin = Math.sin(angle)
            const startWeight = Math.sin((1 - progress) * angle) / sin
            const endWeight = Math.sin(progress * angle) / sin
            
            const interpolatedDir = startDir.clone().multiplyScalar(startWeight)
              .add(endDir.clone().multiplyScalar(endWeight))
            
            camera.position.copy(interpolatedDir.multiplyScalar(sphereRadius))
          }
        }
      })
      
      // Animate camera target
      gsap.to(controls.target, {
        x: targetCameraTarget.x,
        y: targetCameraTarget.y,
        z: targetCameraTarget.z,
        duration: duration,
        ease: easing,
        onUpdate: () => {
          controls.update()
        },
        onComplete: () => {
          controls.enabled = true
          setIsModelMoving(false)
          
          // Auto-trigger tooltip after camera settles - faster now
          const tooltipDelay = shouldMakeSmallAdjustment ? 200 : 400
          setTimeout(() => {
            console.log('=== HOTSPOT TOOLTIP DEBUG ===')
            console.log('Original feature point passed to focusOnFeaturePoint:', featurePoint)
            console.log('Grid:', featurePoint.grid)
            console.log('Header:', featurePoint.header)
            console.log('Title:', featurePoint.title) 
            console.log('Subtext:', featurePoint.subtext)
            console.log('Content:', featurePoint.content)
            
            if (onAnchorClick) {
              const screenPosition = calculateHotspotScreenPosition(featurePoint)
              console.log('Calculated screen position:', screenPosition)
              console.log('About to call onAnchorClick with:', featurePoint)
              onAnchorClick(featurePoint, screenPosition)
            }
          }, tooltipDelay)
        }
      })
    } catch (error) {
      console.error('Error animating camera for hotspot:', error)
      controls.enabled = true
      setIsModelMoving(false)
    }
  }

  // Create labeled debug camera sphere with vertex coordinates
  const createDebugCameraSphere = () => {
    if (!sceneRef.current) return

    const scene = sceneRef.current
    const sphereRadius = 3.5

    // Create wireframe sphere
    const sphereGeometry = new THREE.SphereGeometry(sphereRadius, 16, 12) // Lower resolution for cleaner grid
    const sphereMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x00ff00, 
      wireframe: true, 
      transparent: true, 
      opacity: 0.6 
    })
    const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial)

    // Create vertex labels for sphere positions
    const vertexGroup = new THREE.Group()
    const positions = sphereGeometry.attributes.position
    
    // Store all sphere vertices for flexible positioning
    const allVertices = []
    for (let i = 0; i < positions.count; i++) {
      const vertex = new THREE.Vector3()
      vertex.fromBufferAttribute(positions, i)
      allVertices.push(vertex)
    }
    
    // Find vertex north of FRONT (one edge away) - look for vertices slightly above and forward
    const frontPos = new THREE.Vector3(0, 0, sphereRadius)
    let northOfFrontVertex = null
    let minDistance = Infinity
    
    // Look for vertices that are in front hemisphere, slightly above center, and close to FRONT
    allVertices.forEach((vertex, index) => {
      // Check if vertex is forward-facing (z > 0.8 * radius) and slightly above (small positive Y)
      if (vertex.z > sphereRadius * 0.8 && vertex.y > 0.2 && vertex.y < sphereRadius * 0.4) {
        const distance = vertex.distanceTo(frontPos)
        if (distance > 0.5 && distance < minDistance) { // Not too close to FRONT itself
          minDistance = distance
          northOfFrontVertex = vertex.clone()
        }
      }
    })

    // Sample key positions around the sphere for camera placement
    const keyPositions = [
      { pos: new THREE.Vector3(sphereRadius, 0, 0), label: 'RIGHT', color: 0xff0000 },
      { pos: new THREE.Vector3(-sphereRadius, 0, 0), label: 'LEFT', color: 0xff0000 },
      { pos: new THREE.Vector3(0, sphereRadius, 0), label: 'TOP', color: 0xff0000 },
      { pos: new THREE.Vector3(0, -sphereRadius, 0), label: 'BOTTOM', color: 0xff0000 },
      { pos: new THREE.Vector3(0, 0, sphereRadius), label: 'FRONT', color: 0xff0000 },
      { pos: new THREE.Vector3(0, 0, -sphereRadius), label: 'BACK', color: 0xff0000 },
      { pos: new THREE.Vector3(sphereRadius * 0.7, sphereRadius * 0.7, 0), label: 'TOP-RIGHT', color: 0xff0000 },
      { pos: new THREE.Vector3(-sphereRadius * 0.7, sphereRadius * 0.7, 0), label: 'TOP-LEFT', color: 0xff0000 },
      { pos: new THREE.Vector3(0, sphereRadius * 0.7, sphereRadius * 0.7), label: 'TOP-FRONT', color: 0xff0000 },
      { pos: new THREE.Vector3(0, sphereRadius * 0.7, -sphereRadius * 0.7), label: 'TOP-BACK', color: 0xff0000 },
      { pos: new THREE.Vector3(sphereRadius * 0.7, 0, sphereRadius * 0.7), label: 'FRONT-RIGHT', color: 0xff0000 },
      { pos: new THREE.Vector3(-sphereRadius * 0.7, 0, sphereRadius * 0.7), label: 'FRONT-LEFT', color: 0xff0000 },
    ]
    
    // Add the north-of-front vertex if found
    if (northOfFrontVertex) {
      keyPositions.push({
        pos: northOfFrontVertex,
        label: 'N-FRONT',
        color: 0x00ffff // Cyan to distinguish it
      })
      console.log('Found vertex north of FRONT for [3,2,3]:', northOfFrontVertex)
    }

    keyPositions.forEach(({ pos, label, color }) => {
      // Create vertex marker
      const markerGeometry = new THREE.SphereGeometry(0.1, 8, 6)
      const markerMaterial = new THREE.MeshBasicMaterial({ color: color || 0xff0000 })
      const marker = new THREE.Mesh(markerGeometry, markerMaterial)
      marker.position.copy(pos)
      marker.userData = { cameraPosition: pos.clone(), label } // Store for camera positioning
      vertexGroup.add(marker)

      // Create label
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      canvas.width = 128
      canvas.height = 32
      
      context.font = 'bold 14px Arial'
      context.fillStyle = label === 'N-FRONT' ? 'cyan' : 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.fillStyle = 'black'
      context.textAlign = 'center'
      context.fillText(label, 64, 20)
      
      const texture = new THREE.CanvasTexture(canvas)
      const spriteMaterial = new THREE.SpriteMaterial({ map: texture })
      const sprite = new THREE.Sprite(spriteMaterial)
      sprite.position.copy(pos)
      sprite.position.multiplyScalar(1.1) // Slightly outside sphere
      sprite.scale.set(0.5, 0.125, 1)
      vertexGroup.add(sprite)
    })
    
    // Also show a smaller sample of all vertices for reference (every 8th vertex to reduce clutter)
    allVertices.forEach((vertex, index) => {
      if (index % 8 === 0) {
        const smallMarkerGeometry = new THREE.SphereGeometry(0.03, 6, 4)
        const smallMarkerMaterial = new THREE.MeshBasicMaterial({ 
          color: 0x888888, 
          transparent: true, 
          opacity: 0.3 
        })
        const smallMarker = new THREE.Mesh(smallMarkerGeometry, smallMarkerMaterial)
        smallMarker.position.copy(vertex)
        smallMarker.userData = { 
          cameraPosition: vertex.clone(), 
          label: `V${index}`,
          isGenericVertex: true
        }
        vertexGroup.add(smallMarker)
      }
    })

    const sphereGroup = new THREE.Group()
    sphereGroup.add(sphere)
    sphereGroup.add(vertexGroup)
    
    scene.add(sphereGroup)
    return sphereGroup
  }

  // Create camera sphere visualization
  const createCameraSphere = () => {
    if (!sceneRef.current) return

    const scene = sceneRef.current
    const sphereRadius = 3.5

    // Create wireframe sphere
    const sphereGeometry = new THREE.SphereGeometry(sphereRadius, 32, 16)
    const sphereMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x00ff00, 
      wireframe: true, 
      transparent: true, 
      opacity: 0.3 
    })
    const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial)

    // Create camera position markers for each hotspot - aligned with actual positions
    const markerGroup = new THREE.Group()
    
    if (featurePoints && modelRef.current) {
      const model = modelRef.current
      const proxySystem = model.userData.proxyBoxSystem
      
      if (proxySystem) {
        featurePoints.forEach((point, index) => {
          if (point.grid) {
            const [gridX, gridY, gridZ] = point.grid
            
            // Get actual hotspot position
            const hotspotLocalPos = proxySystem.getGridPosition(gridX, gridY, gridZ)
            const hotspotWorldPos = hotspotLocalPos.clone()
            model.localToWorld(hotspotWorldPos)
            
            // Calculate camera position aligned with hotspot
            const modelCenter = new THREE.Vector3(0, 0, 0)
            const directionToHotspot = new THREE.Vector3().subVectors(hotspotWorldPos, modelCenter).normalize()
            const cameraPos = directionToHotspot.multiplyScalar(sphereRadius)
            
            // Create camera position marker (red)
            const markerGeometry = new THREE.SphereGeometry(0.15, 8, 6)
            const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 })
            const marker = new THREE.Mesh(markerGeometry, markerMaterial)
            marker.position.copy(cameraPos)
            
            // Create hotspot position marker (blue)
            const hotspotMarkerGeometry = new THREE.SphereGeometry(0.08, 8, 6)
            const hotspotMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff })
            const hotspotMarker = new THREE.Mesh(hotspotMarkerGeometry, hotspotMarkerMaterial)
            hotspotMarker.position.copy(hotspotWorldPos)
            
            // Add line from camera position to hotspot (green)
            const lineGeometry = new THREE.BufferGeometry().setFromPoints([
              cameraPos,
              hotspotWorldPos
            ])
            const lineMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00, opacity: 0.8, transparent: true })
            const line = new THREE.Line(lineGeometry, lineMaterial)
            
            markerGroup.add(marker)       // Red camera position
            markerGroup.add(hotspotMarker) // Blue hotspot position  
            markerGroup.add(line)         // Green sight line
          }
        })
      }
    }

    const sphereGroup = new THREE.Group()
    sphereGroup.add(sphere)
    sphereGroup.add(markerGroup)
    
    scene.add(sphereGroup)
    setCameraSphere(sphereGroup)
    
    console.log('Camera sphere visualization created')
  }

  // Toggle camera sphere visibility
  const toggleCameraSphere = () => {
    if (cameraSphere) {
      sceneRef.current.remove(cameraSphere)
      setCameraSphere(null)
      console.log('Camera sphere hidden')
    } else {
      createCameraSphere()
    }
  }

  // Add keyboard shortcut for sphere toggle
  useEffect(() => {
    const handleKeyPress = (event) => {
      // This functionality is now handled in the main keyboard shortcut handler above
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [cameraSphere, featurePoints])

  const resetCameraView = () => {
    if (!cameraRef.current || !controlsRef.current || !modelRef.current) return
    
    const camera = cameraRef.current
    const controls = controlsRef.current
    const model = modelRef.current
    
    controls.enabled = false
    setHasBeenTouched(false)
    setIsModelMoving(true)
    
    // Reset both camera AND model rotation to initial state using spherical interpolation
    const startPos = camera.position.clone()
    const endPos = CAMERA_POSITION.clone()
    
    // Ensure both positions are on the same sphere radius
    const sphereRadius = startPos.length()
    endPos.normalize().multiplyScalar(sphereRadius)
    
    gsap.to({ progress: 0 }, {
      progress: 1,
      duration: 1.0,
      ease: "power2.out",
      onUpdate: function() {
        // Use spherical linear interpolation (SLERP) for smooth arc movement
        const progress = this.targets()[0].progress
        
        // Convert to unit vectors for SLERP
        const startDir = startPos.clone().normalize()
        const endDir = endPos.clone().normalize()
        
        // Calculate the angle between vectors
        const dot = startDir.dot(endDir)
        const angle = Math.acos(Math.max(-1, Math.min(1, dot)))
        
        // Handle case where vectors are very close (avoid division by zero)
        if (angle < 0.01) {
          camera.position.lerpVectors(startPos, endPos, progress)
        } else {
          // Spherical interpolation
          const sin = Math.sin(angle)
          const startWeight = Math.sin((1 - progress) * angle) / sin
          const endWeight = Math.sin(progress * angle) / sin
          
          const interpolatedDir = startDir.clone().multiplyScalar(startWeight)
            .add(endDir.clone().multiplyScalar(endWeight))
          
          camera.position.copy(interpolatedDir.multiplyScalar(sphereRadius))
        }
      }
    })
    
    // Reset model rotation to initial orientation
    gsap.to(model.rotation, {
      x: 0,
      y: 0,
      z: 0,
      duration: 1.0,
      ease: "power2.out"
    })
    
    // Reset camera target and handle final completion
    gsap.to(controls.target, {
      x: CAMERA_TARGET.x,
      y: CAMERA_TARGET.y,
      z: CAMERA_TARGET.z,
      duration: 1.0,
      ease: "power2.out",
      onComplete: () => {
        // Re-enable controls after ALL animations complete
        controls.enabled = true
        controls.update()
        setIsModelMoving(false)
        console.log('Reset complete - controls re-enabled')
      }
    })
  }

  // Force hotspot recalculation (useful after model changes)
  const forceHotspotUpdate = () => {
    if (controlsRef.current) {
      console.log('Forcing hotspot recalculation via controls update')
      controlsRef.current.update()
    }
  }

  // Expose reset and update functions - use useCallback to prevent infinite renders
  useEffect(() => {
    if (onCameraChange) {
      onCameraChange({ 
        hasMoved: hasBeenTouched, 
        resetView: resetCameraView,
        forceHotspotUpdate: forceHotspotUpdate
      })
    }
  }, [hasBeenTouched]) // Remove onCameraChange from deps to prevent infinite loop

  // Animation loop
  useEffect(() => {
    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate)
      
      if (controlsRef.current) {
        controlsRef.current.update()
      }
      
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current)
      }
    }

    animate()

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  const handleCanvasClick = (event) => {
    console.log('Canvas clicked! Debug mode:', debugMode)
    
    // Debug mode: find grid coordinates on model click
    if (debugMode && modelRef.current) {
      const rect = event.target.getBoundingClientRect()
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      const raycaster = new THREE.Raycaster()
      raycaster.setFromCamera({ x, y }, cameraRef.current)

      const intersects = raycaster.intersectObject(modelRef.current, true)
      
      if (intersects.length > 0) {
        const point = intersects[0].point
        const proxySystem = modelRef.current.userData.proxyBoxSystem
        
        // Find closest grid position
        let closestGrid = [1, 1, 1] // Default center
        let closestDistance = Infinity
        
        for (let x = 0; x < 4; x++) {
          for (let y = 0; y < 3; y++) {
            for (let z = 0; z < 3; z++) {
              const gridPos = proxySystem.getGridPosition(x, y, z)
              const distance = point.distanceTo(gridPos)
              if (distance < closestDistance) {
                closestDistance = distance
                closestGrid = [x, y, z]
              }
            }
          }
        }
        
        const [gx, gy, gz] = closestGrid
        const gridPos = proxySystem.getGridPosition(gx, gy, gz)
        const gridNormal = proxySystem.getGridNormal(gx, gy, gz)
        
        console.log('🎯 Grid Coordinate Found:')
        console.log(`Grid position: [${gx}, ${gy}, ${gz}]`)
        console.log(`World position: [${gridPos.x.toFixed(4)}, ${gridPos.y.toFixed(4)}, ${gridPos.z.toFixed(4)}]`)
        console.log(`Grid normal: [${gridNormal.x}, ${gridNormal.y}, ${gridNormal.z}]`)
        console.log('Copy this to anchors.json:')
        console.log(`{ "grid": [${gx}, ${gy}, ${gz}], "title": "Feature Title", "content": "Feature description" }`)
      }
    }
    
    // Only close tooltip if not clicking on an anchor
    if (!event.target.closest('.anchor-point')) {
      onSceneClick()
    }
  }

  return (
    <div className="relative w-full h-full">
      <canvas 
        ref={canvasRef} 
        className="w-full h-full"
        onClick={handleCanvasClick}
        onMouseDown={(e) => {
          if (debugMode) {
            console.log('Mouse down on canvas - debug mode active')
          }
        }}
      />
      
      {/* Render 3D hotspots - hide during model switching */}
      {modelInitialized && !isModelSwitching && featurePoints.map((point, index) => {
        return (
          <Hotspot3D
            key={`${modelPath}-${index}`} // Force remount when model changes
            point={point}
            model={modelRef.current}
            scene={sceneRef.current}
            camera={cameraRef.current}
            isModelMoving={isModelMoving}
            onHotspotClick={(clickedPoint, screenPosition) => {
              console.log('=== 3D HOTSPOT CLICKED ===')
              console.log('Original feature point from map:', point)
              console.log('Clicked point from Hotspot3D:', clickedPoint)
              console.log('Are they the same object?', point === clickedPoint)
              console.log('Grid comparison - original:', point.grid, 'clicked:', clickedPoint.grid)
              console.log('Header comparison - original:', point.header, 'clicked:', clickedPoint.header)
              console.log('Screen position from click:', screenPosition)
              
              // Focus camera and show tooltip (tooltip will be handled after camera settles)
              focusOnFeaturePoint(clickedPoint)
            }}
          />
        )
      })}
      
      {/* Debug Controls */}
      {(showDebugSphere || showLights) && (
        <div className="absolute top-4 right-4 bg-black bg-opacity-80 text-white p-4 rounded-lg text-sm max-w-xs">
          <h3 className="font-bold mb-2">Debug Controls</h3>
          
          {showDebugSphere && (
            <div className="mb-4">
              <p className="text-green-400 mb-1">🟢 Camera Sphere Active</p>
              <p className="text-xs text-gray-300">Labels show camera positions for [3,2,3] hotspot</p>
            </div>
          )}
          
          {showLights && (
            <div className="space-y-2">
              <p className="text-yellow-400 mb-2">💡 Light Controls</p>
              
              {Object.entries(lightIntensities).map(([name, value]) => (
                <div key={name} className="flex items-center space-x-2">
                  <label className="text-xs w-16 capitalize">{name}:</label>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    step="0.1"
                    value={value}
                    onChange={(e) => setLightIntensities(prev => ({
                      ...prev,
                      [name]: parseFloat(e.target.value)
                    }))}
                    className="flex-1"
                  />
                  <span className="text-xs w-8">{value}</span>
                </div>
              ))}
              
              <div className="mt-2 flex space-x-1">
                <button
                  onClick={() => setLightIntensities(LIGHTING_DEFAULTS)}
                  className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs flex-1"
                >
                  Reset Defaults
                </button>
                
                <button
                  onClick={() => {
                    // Generate code snippet with current light values
                    const codeSnippet = `// Updated light intensities - replace the LIGHTING_DEFAULTS object in Scene3D.jsx
// Around line 1601 in Scene3D.jsx

const LIGHTING_DEFAULTS = {
  key: ${lightIntensities.key},
  fill: ${lightIntensities.fill},
  rightFill: ${lightIntensities.rightFill},
  bottom: ${lightIntensities.bottom},
  rim: ${lightIntensities.rim},
  ambient: ${lightIntensities.ambient}
}`
                    
                    // Copy to clipboard
                    navigator.clipboard.writeText(codeSnippet).then(() => {
                      console.log('Light settings code snippet copied to clipboard!')
                      // Show brief visual feedback
                      const button = event.target
                      const originalText = button.textContent
                      button.textContent = '✓ Copied!'
                      button.style.backgroundColor = '#10b981'
                      setTimeout(() => {
                        button.textContent = originalText
                        button.style.backgroundColor = ''
                      }, 2000)
                    }).catch(err => {
                      console.error('Failed to copy code snippet:', err)
                      // Fallback - show modal with code snippet for manual copying
                      console.log('\n' + codeSnippet + '\n')
                      setCodeSnippetModal(codeSnippet)
                    })
                  }}
                  className="px-2 py-1 bg-blue-700 hover:bg-blue-600 rounded text-xs flex-1"
                  title="Copy code snippet to clipboard"
                >
                  📋 Export Code
                </button>
              </div>
            </div>
          )}
          
          <div className="mt-4 text-xs text-gray-400">
            <p>Press 'S' - Toggle Camera Sphere</p>
            <p>Press 'L' - Toggle Lights</p>
            <p>Press 'G' - Toggle Grid</p>
            <p>Press 'D' - Debug Coordinate Mode</p>
          </div>
        </div>
      )}
      
      {/* Code Snippet Modal */}
      {codeSnippetModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setCodeSnippetModal(null)}>
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Light Settings Code Snippet</h3>
              <button 
                onClick={() => setCodeSnippetModal(null)}
                className="text-gray-500 hover:text-gray-700 text-xl"
              >
                ×
              </button>
            </div>
            
            <p className="text-sm text-gray-600 mb-3">
              Copy this code and paste it into Scene3D.jsx around line 1601:
            </p>
            
            <textarea
              value={codeSnippetModal}
              readOnly
              className="w-full h-40 p-3 bg-gray-100 border rounded font-mono text-sm resize-none"
              onClick={e => e.target.select()}
            />
            
            <div className="flex justify-end space-x-2 mt-4">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(codeSnippetModal).then(() => {
                    alert('Code copied to clipboard!')
                    setCodeSnippetModal(null)
                  }).catch(() => {
                    alert('Please manually copy the code from the text area above')
                  })
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Copy to Clipboard
              </button>
              <button
                onClick={() => setCodeSnippetModal(null)}
                className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Shared lighting constants - used by both UI and actual lighting
const LIGHTING_DEFAULTS = {
  key: 1.2,
  fill: 2.3,
  rightFill: 1.6,
  bottom: 2.7,
  rim: 1.3,
  ambient: 0.3
}

const addArtisticLighting = (scene, intensities = {}) => {
  console.log('Adding even, diffuse lighting for better detail visibility on dark models')
  
  // Use shared lighting constants
  const lightIntensities = { ...LIGHTING_DEFAULTS, ...intensities }
  
  // Multiple soft lights for even coverage - key light from front
  const keyLight = new THREE.DirectionalLight(0xffffff, lightIntensities.key)
  keyLight.position.set(2, 3, 3)
  keyLight.castShadow = false
  keyLight.name = 'keyLight'
  scene.add(keyLight)

  // Strong fill light from left side for wraparound lighting
  const fillLight = new THREE.DirectionalLight(0xffffff, lightIntensities.fill)
  fillLight.position.set(-4, 2, 3)
  fillLight.castShadow = false
  fillLight.name = 'fillLight'
  scene.add(fillLight)

  // Additional fill from right for even more coverage
  const rightFillLight = new THREE.DirectionalLight(0xffffff, lightIntensities.rightFill)
  rightFillLight.position.set(4, 1, 2)
  rightFillLight.castShadow = false
  rightFillLight.name = 'rightFillLight'
  scene.add(rightFillLight)

  // Bottom light to lift shadows on lower part of model
  const bottomLight = new THREE.DirectionalLight(0xffffff, lightIntensities.bottom)
  bottomLight.position.set(0, -2, 3)
  bottomLight.castShadow = false
  bottomLight.name = 'bottomLight'
  scene.add(bottomLight)

  // Soft rim light from behind for edge definition
  const rimLight = new THREE.DirectionalLight(0xffffff, lightIntensities.rim)
  rimLight.position.set(-1, 3, -4)
  rimLight.castShadow = false
  rimLight.name = 'rimLight'
  scene.add(rimLight)

  // High ambient light for overall brightness - crucial for dark materials
  const ambientLight = new THREE.AmbientLight(0xffffff, lightIntensities.ambient)
  ambientLight.name = 'ambientLight'
  scene.add(ambientLight)
  
  return {
    keyLight, fillLight, rightFillLight, bottomLight, rimLight, ambientLight
  }
}

// Create yellow spheres at light positions for debugging
const createLightVisualization = (scene) => {
  const lightGroup = new THREE.Group()
  
  const lightPositions = [
    { pos: [2, 3, 3], label: 'KEY', color: 0xffff00 },
    { pos: [-4, 2, 3], label: 'FILL', color: 0xffa500 },
    { pos: [4, 1, 2], label: 'RIGHT', color: 0x00ff00 },
    { pos: [0, -2, 3], label: 'BOTTOM', color: 0x0080ff },
    { pos: [-1, 3, -4], label: 'RIM', color: 0xff0080 }
  ]
  
  lightPositions.forEach(({ pos, label, color }) => {
    // Create yellow sphere at light position
    const sphereGeometry = new THREE.SphereGeometry(0.2, 16, 12)
    const sphereMaterial = new THREE.MeshBasicMaterial({ color })
    const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial)
    sphere.position.set(pos[0], pos[1], pos[2])
    lightGroup.add(sphere)
    
    // Create label
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    canvas.width = 80
    canvas.height = 24
    
    context.font = 'bold 12px Arial'
    context.fillStyle = 'yellow'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = 'black'
    context.textAlign = 'center'
    context.fillText(label, 40, 16)
    
    const texture = new THREE.CanvasTexture(canvas)
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture })
    const sprite = new THREE.Sprite(spriteMaterial)
    sprite.position.set(pos[0], pos[1] + 0.5, pos[2])
    sprite.scale.set(0.4, 0.1, 1)
    lightGroup.add(sprite)
  })
  
  scene.add(lightGroup)
  return lightGroup
}


export default Scene3D