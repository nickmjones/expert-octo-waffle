import { useRef, useEffect, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import gsap from 'gsap'
import AnchorPoint from './AnchorPoint'
import { centerAndScaleModel } from '../utils/modelUtils'

// Camera configuration - closer 3/4 view 
const CAMERA_POSITION = { x: 1.5, y: 2.5, z: 1.5 }
const CAMERA_TARGET = { x: 0, y: 0, z: 0 }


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
  onLoadingStart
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
      alpha: true 
    })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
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
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
      controls.dispose()
      renderer.dispose()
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
    const loader = new GLTFLoader()
    
    // Notify that loading has started (for swatch animation)
    if (onLoadingStart) {
      onLoadingStart()
    }
    
    // Report loading start
    if (onLoadingProgress) {
      onLoadingProgress({
        loaded: 0,
        total: 100,
        currentAsset: `Loading ${modelUrl.split('/').pop()}...`
      })
    }
    
    try {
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

      // Remove existing model
      if (modelRef.current) {
        sceneRef.current.remove(modelRef.current)
      }

      const model = gltf.scene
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
  console.log('Adding artistic three-light setup.')
  
  // Main key light
  const keyLight = new THREE.DirectionalLight(0xffffff, 3.5)
  keyLight.position.set(5, 8, 3)
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight(0xffffff, 4.0)
  fillLight.position.set(-4, 4, 2)
  scene.add(fillLight)

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.8)
  rimLight.position.set(-2, 3, -5)
  scene.add(rimLight)

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambientLight)
}


export default Scene3D