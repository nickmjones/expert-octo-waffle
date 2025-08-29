import { useEffect, useState, useRef } from 'react'
import * as THREE from 'three'

const AnchorPoint = ({ point, model, camera, isRotating, onAnchorClick, onAnchorFocus }) => {
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [visible, setVisible] = useState(true)
  const [scale, setScale] = useState(1)
  const [isActive, setIsActive] = useState(false)
  const [isInteracting, setIsInteracting] = useState(false)
  const elementRef = useRef()
  const settleTimerRef = useRef()

  // Hide immediately on rotation start, delay show after rotation stops
  useEffect(() => {
    if (isRotating) {
      setIsActive(false)
      setIsInteracting(true)
      
      // Clear any existing timer
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current)
        settleTimerRef.current = null
      }
    } else {
      // Rotation stopped - wait a moment before showing anchors
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current)
      }
      
      settleTimerRef.current = setTimeout(() => {
        setIsInteracting(false)
        settleTimerRef.current = null
      }, 300) // Wait for model to settle
    }
    
    return () => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current)
      }
    }
  }, [isRotating])

  // Update anchor position and visibility
  useEffect(() => {
    if (!model || !camera || !point) return

    const updateAnchor = () => {
      // Ensure matrices are updated
      model.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      const worldPosition = new THREE.Vector3()
      
      // Handle both grid and position coordinate systems
      if (point.grid) {
        // Use the stored proxy box system from model userData
        if (!model.userData.proxyBoxSystem) {
          console.warn('Model does not have a stored proxy box system')
          return
        }
        
        // Check if this anchor is on an outer face (not inside the box)
        const [gridX, gridY, gridZ] = point.grid
        const divisions = { x: 6, y: 4, z: 4 }
        
        const isOnOuterFace = (
          gridX === 0 || gridX === (divisions.x - 1) ||  // Left or right face
          gridY === 0 || gridY === (divisions.y - 1) ||  // Bottom or top face  
          gridZ === 0 || gridZ === (divisions.z - 1)     // Front or back face
        )
        
        if (!isOnOuterFace) {
          // This anchor is inside the box - don't show it
          setVisible(false)
          return
        }
        
        // Use the proxy system - the source of truth for all positioning
        if (!model.userData.proxyBoxSystem) {
          console.warn('Model does not have a stored proxy box system')
          return
        }
        
        const proxySystem = model.userData.proxyBoxSystem
        
        // Get position directly from proxy system and transform to world space
        const localPosition = proxySystem.getGridPosition(point.grid[0], point.grid[1], point.grid[2])
        worldPosition.copy(localPosition).applyMatrix4(model.matrixWorld)
        
        // Debug logging to see if positions match
        if (point.header && point.header.includes('Tap')) {
          console.log(`Anchor "${point.header}" grid [${point.grid}] -> world:`, worldPosition)
        }
      } else if (point.position) {
        // Legacy position system
        worldPosition.copy(point.position).applyMatrix4(model.matrixWorld)
      } else {
        return // No valid coordinates
      }
      

      // Project to screen coordinates
      const screenPosition = worldPosition.clone().project(camera)
      
      // Ensure we have valid screen coordinates before calculating pixel position
      if (!isFinite(screenPosition.x) || !isFinite(screenPosition.y) || !isFinite(screenPosition.z)) {
        console.warn('Invalid screen position:', screenPosition)
        return
      }
      
      const x = (screenPosition.x * 0.5 + 0.5) * window.innerWidth
      const y = (-screenPosition.y * 0.5 + 0.5) * window.innerHeight
      
      setPosition({ x, y })

      // Check if in camera frustum
      const isInFrustum = screenPosition.z > -1 && screenPosition.z < 1 && 
                         screenPosition.x >= -1 && screenPosition.x <= 1 &&
                         screenPosition.y >= -1 && screenPosition.y <= 1

      // Check if the face this anchor is on is visible to the camera
      let faceVisible = true
      if (point.grid) {
        const [gridX, gridY, gridZ] = point.grid
        const divisions = { x: 6, y: 4, z: 4 }
        
        // Determine which face this anchor is on based on grid boundaries
        let faceNormal = new THREE.Vector3(0, 1, 0) // Default
        
        if (gridX === 0) {
          faceNormal.set(-1, 0, 0) // Left face
        } else if (gridX === divisions.x - 1) {
          faceNormal.set(1, 0, 0) // Right face  
        } else if (gridY === 0) {
          faceNormal.set(0, -1, 0) // Bottom face
        } else if (gridY === divisions.y - 1) {
          faceNormal.set(0, 1, 0) // Top face
        } else if (gridZ === 0) {
          faceNormal.set(0, 0, -1) // Front face
        } else if (gridZ === divisions.z - 1) {
          faceNormal.set(0, 0, 1) // Back face
        }
        
        // Transform normal from model space to world space
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(model.matrixWorld)
        faceNormal.applyMatrix3(normalMatrix).normalize()
        
        // Calculate view direction from anchor to camera
        const viewDirection = new THREE.Vector3().subVectors(camera.position, worldPosition).normalize()
        
        // Face is visible if normal points toward camera (dot product > 0)
        const dotProduct = faceNormal.dot(viewDirection)
        faceVisible = dotProduct > 0.2 // Small threshold to avoid edge cases
      }

      // Show anchor if in frustum and not currently interacting  
      const shouldBeVisible = isInFrustum && faceVisible && !isInteracting
      setVisible(shouldBeVisible)
      
      // Debug visibility for first anchor
      if (point.header && point.header.includes('Tap')) {
        console.log(`Anchor "${point.header}": frustum=${isInFrustum}, faceVisible=${faceVisible}, interacting=${isInteracting}, isRotating=${isRotating}, visible=${shouldBeVisible}`)
      }

      // Keep consistent scale regardless of camera distance
      setScale(1)
    }

    const animationFrame = requestAnimationFrame(updateAnchor)
    return () => cancelAnimationFrame(animationFrame)
  }, [model, camera, point, isRotating, isInteracting]) // Add dependencies to prevent stale closures

  // Handle smooth visibility transitions - instant hide, gentle show
  useEffect(() => {
    if (!elementRef.current) return
    
    if (isInteracting || isRotating) {
      // Instant hide during interaction/rotation
      elementRef.current.style.opacity = '0'
      elementRef.current.style.transition = 'opacity 0.1s ease-out'
    } else if (visible) {
      // Gentle fade in when becoming visible after settling
      elementRef.current.style.opacity = '1'
      elementRef.current.style.transition = 'opacity 1.0s ease-in'
    } else {
      // Quick fade out when face not visible
      elementRef.current.style.opacity = '0'
      elementRef.current.style.transition = 'opacity 0.4s ease-out'
    }
  }, [isRotating, isInteracting, visible])

  const handleClick = (e) => {
    e.stopPropagation()
    setIsActive(true)
    
    // Capture current anchor position for stable tooltip positioning
    const currentPosition = { x: position.x, y: position.y }
    
    // Focus camera on this anchor point first
    if (onAnchorFocus) {
      onAnchorFocus(point)
    }
    
    // Show tooltip immediately with static position (prevents drift during camera movement)
    onAnchorClick(point, currentPosition)
  }

  const anchorStyle = {
    left: `${position.x - 16}px`,
    top: `${position.y - 16}px`,
    transform: isActive ? 'scale(1.3)' : `scale(${scale})`,
    opacity: visible ? 1 : 0,
    pointerEvents: visible ? 'auto' : 'none',
  }

  return (
    <div
      ref={elementRef}
      className={`anchor-point absolute cursor-pointer w-8 h-8 rounded-full flex items-center justify-center transition-transform duration-200 hover:animate-pulse ${isActive ? 'anchor-active' : ''}`}
      style={{
        ...anchorStyle,
        backgroundColor: 'rgba(168, 85, 247, 0.2)',
      }}
      onClick={handleClick}
    >
      <div 
        className="w-5 h-5 rounded-full flex items-center justify-center"
        style={{ backgroundColor: 'rgba(168, 85, 247, 0.6)' }}
      >
        <div 
          className="w-2 h-2 bg-white rounded-full"
          style={{ boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)' }}
        />
      </div>
    </div>
  )
}

export default AnchorPoint