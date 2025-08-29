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

// Enhanced anti-aliasing configuration
const getOptimalPixelRatio = () => {
  const baseRatio = window.devicePixelRatio || 1
  const maxRatio = 3
  
  // Use higher multiplier for devices that can handle it
  const multiplier = baseRatio <= 1 ? 2 : 1.5
  return Math.min(baseRatio * multiplier, maxRatio)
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
  const [isRotating, setIsRotating] = useState(false)
  const [isFirstLoad, setIsFirstLoad] = useState(true)
  const [hasBeenTouched, setHasBeenTouched] = useState(false)
  const [showGrid, setShowGrid] = useState(false)
  const [isModelMoving, setIsModelMoving] = useState(false)
  const animationFrameRef = useRef()
  const gridGroupRef = useRef()
  const initialCameraPosition = useRef(new THREE.Vector3(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z))
  const initialCameraTarget = useRef(new THREE.Vector3(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z))

  // Add keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (debugMode && event.key === 'd' && event.ctrlKey) {
        console.log('🎯 Debug mode activated via Ctrl+D - click on model to find coordinates')
      }
      
      if (event.key === 'g' || event.key === 'G') {
        setShowGrid(prev => !prev)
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
    renderer.shadowMap.enabled = false // Disable shadows for better performance with higher sampling
    renderer.sortObjects = true // Enable object sorting for better transparency handling
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.screenSpacePanning = false
    controlsRef.current = controls

    // Add lighting
    addArtisticLighting(scene)

    // Handle window resize
    const handleResize = () => {
      const newAspectRatio = window.innerWidth / window.innerHeight
      camera.aspect = newAspectRatio
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
      // Maintain optimal pixel ratio after resize
      renderer.setPixelRatio(getOptimalPixelRatio())
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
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
        onModelLoaded()
      }

    } catch (error) {
      console.error('Failed to load model:', error)
    }
  }

  const animateCameraToPoint = (point) => {
    console.log('=== TOUR POINT CLICKED ===')
    console.log('Point data:', point)
    console.log('Model ref:', !!modelRef.current)
    console.log('Proxy system:', !!modelRef.current?.userData?.proxyBoxSystem)
    
    if (!controlsRef.current || !cameraRef.current || !modelRef.current) {
      console.error('Missing references:', {
        controls: !!controlsRef.current,
        camera: !!cameraRef.current,
        model: !!modelRef.current
      })
      return
    }
    
    const controls = controlsRef.current
    const camera = cameraRef.current
    const model = modelRef.current

    controls.enabled = false

    // Use tour point camera positions (restored from original working version)
    let cameraPos = new THREE.Vector3(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z)
    let cameraTarget = new THREE.Vector3(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z)
    
    if (point.pos) {
      cameraPos = point.pos.clone()
      console.log('Tour camera position:', cameraPos)
    }
    
    if (point.target) {
      cameraTarget = point.target.clone()
      console.log('Tour camera target:', cameraTarget)
    }
    
    console.log('Animating camera from:', camera.position, 'to:', cameraPos)
    console.log('Animating target from:', controls.target, 'to:', cameraTarget)
    
    try {
      // Animate camera position
      gsap.to(camera.position, {
        x: cameraPos.x,
        y: cameraPos.y,
        z: cameraPos.z,
        duration: 1.5,
        ease: "power2.inOut"
      })
      
      // Animate camera target
      gsap.to(controls.target, {
        x: cameraTarget.x,
        y: cameraTarget.y,
        z: cameraTarget.z,
        duration: 1.5,
        ease: "power2.inOut",
        onUpdate: () => {
          controls.update()
        },
        onComplete: () => {
          controls.enabled = true
        
        // Auto-open tooltip by simulating click on the actual anchor element
        if (point.featureIndex !== undefined && featurePoints[point.featureIndex]) {
          const featurePoint = featurePoints[point.featureIndex]
          // Wait for camera to settle and anchors to appear, then find and click the anchor
          setTimeout(() => {
            console.log('Tour looking for anchor to auto-click:', featurePoint.header)
            
            // Find the anchor element that matches this feature point
            const anchorElements = document.querySelectorAll('.anchor-point')
            console.log('Found anchor elements:', anchorElements.length)
            
            // For now, simulate the anchor click programmatically
            if (onAnchorClick) {
              console.log('Tour triggering tooltip for:', featurePoint.header)
              onAnchorClick(featurePoint, null)
            }
          }, 1200) // Longer delay to let anchors fade in
        }
        }
      })
    } catch (error) {
      console.error('Error animating model rotation:', error)
      controls.enabled = true
    }
  }

  const focusOnFeaturePoint = (featurePoint) => {
    if (!modelRef.current || !cameraRef.current || !controlsRef.current) return

    const model = modelRef.current
    const camera = cameraRef.current
    const controls = controlsRef.current

    // Determine which face the hotspot is on based on grid coordinates
    const [gridX, gridY, gridZ] = featurePoint.grid
    const divisions = { x: 6, y: 4, z: 4 }
    
    // Calculate optimal model rotation to showcase the hotspot face
    let targetRotationY = 0
    let targetRotationX = 0
    
    if (gridX === 0) {
      // Left face - rotate model to show left side
      targetRotationY = Math.PI * 0.4
    } else if (gridX === divisions.x - 1) {
      // Right face - rotate model to show right side  
      targetRotationY = -Math.PI * 0.4
    } else if (gridZ === 0) {
      // Front face - minimal rotation, mostly frontal view
      targetRotationY = 0
    } else if (gridZ === divisions.z - 1) {
      // Back face - rotate to show back
      targetRotationY = Math.PI * 0.8
    }
    
    if (gridY === 0) {
      // Bottom face - tilt to show bottom
      targetRotationX = -Math.PI * 0.2
    } else if (gridY === divisions.y - 1) {
      // Top face - tilt to show top
      targetRotationX = Math.PI * 0.2
    }

    // Disable controls during animation
    controls.enabled = false
    setIsModelMoving(true)

    // Animate model rotation for optimal hotspot presentation
    gsap.to(model.rotation, {
      x: targetRotationX,
      y: targetRotationY,
      z: 0,
      duration: 1.2,
      ease: "power2.out"
    })

    // Calculate camera position that maintains good viewing distance
    const modelCenter = new THREE.Vector3(0, 0, 0)
    const currentDistance = camera.position.distanceTo(modelCenter)
    
    // Adjust camera to complement model rotation - move to opposite side for better viewing
    let cameraOffsetY = targetRotationY * -0.6 // Counter-rotate camera
    let cameraOffsetX = targetRotationX * -0.8 // Counter-tilt camera
    
    // Calculate camera position that works well with the model rotation
    const cameraDistance = Math.max(currentDistance, 4.5) // Ensure minimum distance
    const cameraY = 1.2 + Math.sin(cameraOffsetX) * 1.0
    const cameraX = Math.sin(cameraOffsetY) * cameraDistance * 0.7
    const cameraZ = Math.cos(cameraOffsetY) * cameraDistance * 0.7
    
    gsap.to(camera.position, {
      x: cameraX,
      y: cameraY, 
      z: cameraZ,
      duration: 1.2,
      ease: "power2.out",
      onComplete: () => {
        controls.enabled = true
        // Add delay before stopping movement state so hotspots can settle
        setTimeout(() => {
          setIsModelMoving(false)
        }, 200)
      }
    })

    // Keep camera target at model center
    gsap.to(controls.target, {
      x: modelCenter.x,
      y: modelCenter.y,
      z: modelCenter.z,
      duration: 1.2,
      ease: "power2.out",
    })
  }

  const resetCameraView = () => {
    if (!cameraRef.current || !controlsRef.current || !modelRef.current) return
    
    const camera = cameraRef.current
    const controls = controlsRef.current
    const model = modelRef.current
    
    controls.enabled = false
    setHasBeenTouched(false)
    setIsModelMoving(true)
    
    // Reset both camera AND model rotation to initial state
    gsap.to(camera.position, {
      x: CAMERA_POSITION.x,
      y: CAMERA_POSITION.y,
      z: CAMERA_POSITION.z,
      duration: 1.0,
      ease: "power2.out",
      onComplete: () => {
        controls.enabled = true
        controls.update()  // Force controls to update after reset
        // Add delay before stopping movement state
        setTimeout(() => {
          setIsModelMoving(false)
        }, 200)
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
    
    gsap.to(controls.target, {
      x: CAMERA_TARGET.x,
      y: CAMERA_TARGET.y,
      z: CAMERA_TARGET.z,
      duration: 1.0,
      ease: "power2.out",
      onComplete: () => {
        controls.update()  // Force controls to update target
      }
    })
  }

  // Expose reset function - use useCallback to prevent infinite renders
  useEffect(() => {
    if (onCameraChange) {
      onCameraChange({ hasMoved: hasBeenTouched, resetView: resetCameraView })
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
      
      {/* Render 3D hotspots */}
      {modelInitialized && featurePoints.map((point, index) => {
        console.log(`Rendering 3D hotspot ${index}:`, point)
        return (
          <Hotspot3D
            key={index}
            point={point}
            model={modelRef.current}
            scene={sceneRef.current}
            camera={cameraRef.current}
            isModelMoving={isModelMoving}
            onHotspotClick={(point, screenPosition) => {
              // Focus camera on hotspot first
              focusOnFeaturePoint(point)
              // Then show tooltip at screen position
              onAnchorClick(point, screenPosition)
            }}
          />
        )
      })}
    </div>
  )
}

const addArtisticLighting = (scene) => {
  console.log('Adding even, diffuse lighting for better detail visibility on dark models')
  
  // Multiple soft lights for even coverage - key light from front
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8)
  keyLight.position.set(2, 3, 3)
  keyLight.castShadow = false
  scene.add(keyLight)

  // Strong fill light from left side for wraparound lighting
  const fillLight = new THREE.DirectionalLight(0xffffff, 2.2)
  fillLight.position.set(-4, 2, 3)
  fillLight.castShadow = false
  scene.add(fillLight)

  // Additional fill from right for even more coverage
  const rightFillLight = new THREE.DirectionalLight(0xffffff, 1.5)
  rightFillLight.position.set(4, 1, 2)
  rightFillLight.castShadow = false
  scene.add(rightFillLight)

  // Bottom light to lift shadows on lower part of model
  const bottomLight = new THREE.DirectionalLight(0xffffff, 1.0)
  bottomLight.position.set(0, -2, 3)
  bottomLight.castShadow = false
  scene.add(bottomLight)

  // Soft rim light from behind for edge definition
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.8)
  rimLight.position.set(-1, 3, -4)
  rimLight.castShadow = false
  scene.add(rimLight)

  // High ambient light for overall brightness - crucial for dark materials
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.8)
  scene.add(ambientLight)
}


export default Scene3D