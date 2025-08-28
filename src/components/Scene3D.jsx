import { useRef, useEffect, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import gsap from 'gsap'
import AnchorPoint from './AnchorPoint'
import { centerAndScaleModel } from '../utils/modelUtils'

// Camera configuration - matching mock.png reference 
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
const loader = new GLTFLoader()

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
  allModelPaths = [] // Add prop for all model paths for preloading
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
  const animationFrameRef = useRef()
  const initialCameraPosition = useRef(new THREE.Vector3(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z))
  const initialCameraTarget = useRef(new THREE.Vector3(CAMERA_TARGET.x, CAMERA_TARGET.y, CAMERA_TARGET.z))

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

  // Set up orbit controls events
  useEffect(() => {
    if (!controlsRef.current) return

    const controls = controlsRef.current


    const handleControlStart = () => {
      setIsRotating(true)
      setHasBeenTouched(true)
      // Hide tooltip immediately when user starts manipulating
      if (onSceneClick) {
        onSceneClick()
      }
    }

    const handleControlEnd = () => {
      setIsRotating(false)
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
  }, [onCameraChange, onSceneClick])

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
        
        const gltf = await new Promise((resolve, reject) => {
          loader.load(
            modelUrl, 
            resolve, 
            (progress) => {
              // Track download progress
              if (progress.lengthComputable && onLoadingProgress) {
                const percentComplete = (progress.loaded / progress.total) * 100
                onLoadingProgress({
                  loaded: percentComplete,
                  total: 100,
                  currentAsset: `Loading ${modelUrl.split('/').pop()}... ${Math.round(percentComplete)}%`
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

      modelRef.current = model
      const finalScale = centerAndScaleModel(model, 2.5)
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
            ease: "power2.out"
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
        // Subsequent loads: no animation, just appear immediately
        setModelInitialized(true)
        onModelLoaded()
      }

    } catch (error) {
      console.error('Failed to load model:', error)
    }
  }

  const animateCameraToPoint = (point) => {
    const controls = controlsRef.current
    const camera = cameraRef.current

    controls.enabled = false

    gsap.to(camera.position, {
      x: point.pos.x,
      y: point.pos.y,
      z: point.pos.z,
      duration: 1.5,
      ease: "power2.inOut",
      onComplete: () => {
        controls.enabled = true
        
        // Show tooltip for associated feature after tour navigation
        if (point.featureIndex !== undefined && featurePoints[point.featureIndex] && onAnchorClick && !isFirstLoad) {
          const featurePoint = featurePoints[point.featureIndex]
          // Delay to let anchor positioning settle, then show tooltip at anchor position
          setTimeout(() => {
            // Find the anchor's screen position by calculating it from the feature point
            const worldPosition = new THREE.Vector3()
            worldPosition.copy(featurePoint.position).applyMatrix4(modelRef.current.matrixWorld)
            const screenPosition = worldPosition.clone().project(cameraRef.current)
            const anchorPosition = {
              x: (screenPosition.x * 0.5 + 0.5) * window.innerWidth,
              y: (-screenPosition.y * 0.5 + 0.5) * window.innerHeight
            }
            onAnchorClick(featurePoint, anchorPosition)
          }, 800)
        }
      }
    })

    gsap.to(controls.target, {
      x: point.target.x,
      y: point.target.y,
      z: point.target.z,
      duration: 1.5,
      ease: "power2.inOut",
    })
  }

  const focusOnFeaturePoint = (featurePoint) => {
    if (!modelRef.current || !cameraRef.current || !controlsRef.current) return

    const model = modelRef.current
    const camera = cameraRef.current
    const controls = controlsRef.current

    // Get world position of the feature
    const worldPosition = new THREE.Vector3()
    worldPosition.copy(featurePoint.position).applyMatrix4(model.matrixWorld)

    // Calculate camera rotation to look at the feature while maintaining distance
    // Keep the camera at its current distance from the model center
    const modelCenter = new THREE.Vector3(0, 0, 0) // Model is centered at origin
    const currentDistance = camera.position.distanceTo(modelCenter)
    
    // Calculate direction from model center to feature
    const featureDirection = worldPosition.clone().sub(modelCenter).normalize()
    
    // Position camera at current distance along the feature direction
    const newCameraPosition = modelCenter.clone().add(featureDirection.multiplyScalar(currentDistance))

    // Animate camera to new position (gimbal-like rotation)
    controls.enabled = false

    gsap.to(camera.position, {
      x: newCameraPosition.x,
      y: newCameraPosition.y,
      z: newCameraPosition.z,
      duration: 1.0,
      ease: "power2.out",
      onComplete: () => {
        controls.enabled = true
      }
    })

    // Keep target at model center for gimbal-like behavior
    gsap.to(controls.target, {
      x: modelCenter.x,
      y: modelCenter.y,
      z: modelCenter.z,
      duration: 1.0,
      ease: "power2.out",
    })
  }

  const resetCameraView = () => {
    if (!cameraRef.current || !controlsRef.current) return
    
    const camera = cameraRef.current
    const controls = controlsRef.current
    
    controls.enabled = false
    setHasBeenTouched(false)
    
    gsap.to(camera.position, {
      x: CAMERA_POSITION.x,
      y: CAMERA_POSITION.y,
      z: CAMERA_POSITION.z,
      duration: 1.0,
      ease: "power2.out",
      onComplete: () => {
        controls.enabled = true
        controls.update()  // Force controls to update after reset
      }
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

  // Expose reset function
  useEffect(() => {
    if (onCameraChange) {
      onCameraChange({ hasMoved: hasBeenTouched, resetView: resetCameraView })
    }
  }, [onCameraChange, hasBeenTouched])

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
      />
      
      {/* Render anchor points */}
      {modelInitialized && featurePoints.map((point, index) => (
        <AnchorPoint
          key={index}
          point={point}
          model={modelRef.current}
          camera={cameraRef.current}
          isRotating={isRotating}
          onAnchorClick={onAnchorClick}
          onAnchorFocus={focusOnFeaturePoint}
        />
      ))}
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