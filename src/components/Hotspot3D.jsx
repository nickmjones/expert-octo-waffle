import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const Hotspot3D = ({ point, model, scene, camera, onHotspotClick, isModelMoving }) => {
  const hotspotRef = useRef()
  const raycasterRef = useRef(new THREE.Raycaster())
  const mouseRef = useRef(new THREE.Vector2())
  const animationFrameRef = useRef()

  useEffect(() => {
    if (!model || !scene || !point.grid) return

    const proxySystem = model.userData.proxyBoxSystem
    if (!proxySystem) {
      console.warn('No proxy system found for 3D hotspot')
      return
    }

    // Calculate hotspot size relative to model size (like 44px equivalent)
    const modelBox = new THREE.Box3().setFromObject(model)
    const modelSize = modelBox.getSize(new THREE.Vector3())
    const avgModelDimension = (modelSize.x + modelSize.y + modelSize.z) / 3
    
    // Make hotspot size about 0.08% of average model dimension
    const hotspotScale = avgModelDimension * 0.0008
    const ringOuter = hotspotScale
    const ringInner = hotspotScale * 0.7
    const dotSize = hotspotScale * 0.5
    
    // Create 3D hotspot group with redesigned rings and center dot
    const hotspotGroup = new THREE.Group()
    
    // Center white dot - white at 100% opacity when visible
    const dotGeometry = new THREE.CircleGeometry(hotspotScale * 0.3, 32)
    const dotMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xffffff,
      transparent: true, // Make transparent so it can fade with occlusion
      opacity: 1.0,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false
    })
    const dotMesh = new THREE.Mesh(dotGeometry, dotMaterial)
    dotMesh.renderOrder = 1002 // Highest render order
    
    // Wide inner ring - 60% opaque purple, no gap from center dot
    const innerRingGeometry = new THREE.RingGeometry(hotspotScale * 0.3, hotspotScale * 0.8, 32)
    const innerRingMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xa855f7,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false
    })
    const innerRingMesh = new THREE.Mesh(innerRingGeometry, innerRingMaterial)
    innerRingMesh.renderOrder = 1001
    
    // Slim outer ring - 15% opaque purple
    const outerRingGeometry = new THREE.RingGeometry(hotspotScale * 0.8, hotspotScale, 32)
    const outerRingMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xa855f7,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false
    })
    const outerRingMesh = new THREE.Mesh(outerRingGeometry, outerRingMaterial)
    outerRingMesh.renderOrder = 1000
    
    hotspotGroup.add(outerRingMesh) // Add from back to front
    hotspotGroup.add(innerRingMesh)
    hotspotGroup.add(dotMesh)
    
    const hotspotMesh = hotspotGroup
    
    // Position hotspot using proxy system coordinates
    const localPosition = proxySystem.getGridPosition(point.grid[0], point.grid[1], point.grid[2])
    hotspotMesh.position.copy(localPosition)
    
    // Get face normal for offset positioning (but don't use for rotation - we'll billboard instead)
    const faceNormal = proxySystem.getGridNormal(point.grid[0], point.grid[1], point.grid[2])
    
    // Offset slightly outward from surface to prevent z-fighting
    const offset = faceNormal.clone().multiplyScalar(hotspotScale * 0.5)
    hotspotMesh.position.add(offset)
    
    // Store reference to the point data
    hotspotMesh.userData = { 
      point: point,
      isHotspot: true 
    }
    
    // Add hotspot as child of model so it transforms with model
    model.add(hotspotMesh)
    hotspotRef.current = hotspotMesh

    // Add hover effects
    const onMouseEnter = () => {
      hotspotMesh.scale.setScalar(1.3)
      innerRingMesh.material.opacity = 0.8 // Brighten inner ring
      outerRingMesh.material.opacity = 0.25 // Slightly brighten outer ring
      // Dot stays solid white
    }
    
    const onMouseLeave = () => {
      hotspotMesh.scale.setScalar(1.0)
      innerRingMesh.material.opacity = 0.6 // Back to normal
      outerRingMesh.material.opacity = 0.15 // Back to subtle
      // Dot stays solid white
    }

    // Store hover functions for cleanup
    hotspotMesh.userData.onMouseEnter = onMouseEnter
    hotspotMesh.userData.onMouseLeave = onMouseLeave

    return () => {
      if (hotspotRef.current && model) {
        model.remove(hotspotRef.current)
        // Dispose of all geometries and materials
        dotGeometry.dispose()
        dotMaterial.dispose()
        innerRingGeometry.dispose()
        innerRingMaterial.dispose()
        outerRingGeometry.dispose()
        outerRingMaterial.dispose()
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [model, scene, point])

  // Billboard behavior - always face camera + handle fade animations
  useEffect(() => {
    if (!camera || !hotspotRef.current) return

    const hotspotMesh = hotspotRef.current
    const outerRingMesh = hotspotMesh.children[0] // First added
    const innerRingMesh = hotspotMesh.children[1] // Second added  
    const dotMesh = hotspotMesh.children[2] // Third added

    const updateHotspot = () => {
      // Billboard behavior - make hotspot always face camera
      hotspotMesh.lookAt(camera.position)

      // Check if this hotspot should be visible based on face orientation
      let isOccluded = false
      if (point.grid) {
        // Get face normal from proxy system
        const proxySystem = model.userData.proxyBoxSystem
        if (proxySystem) {
          const faceNormal = proxySystem.getGridNormal(point.grid[0], point.grid[1], point.grid[2])
          
          // Transform normal from model space to world space
          const worldNormal = faceNormal.clone()
          const normalMatrix = new THREE.Matrix3().getNormalMatrix(model.matrixWorld)
          worldNormal.applyMatrix3(normalMatrix).normalize()
          
          // Calculate view direction from hotspot to camera
          const hotspotWorldPos = new THREE.Vector3()
          hotspotMesh.getWorldPosition(hotspotWorldPos)
          const viewDirection = new THREE.Vector3().subVectors(camera.position, hotspotWorldPos).normalize()
          
          // Face is visible if normal points toward camera (dot product > 0)
          const dotProduct = worldNormal.dot(viewDirection)
          isOccluded = dotProduct < 0.2 // Hide if face is not facing camera
        }
      }

      // Handle fade animations based on model movement and occlusion
      if (isModelMoving || isOccluded) {
        // Fast fade out when model is moving or hotspot is occluded
        innerRingMesh.material.opacity = Math.max(0, innerRingMesh.material.opacity - 0.05)
        outerRingMesh.material.opacity = Math.max(0, outerRingMesh.material.opacity - 0.05)
        dotMesh.material.opacity = Math.max(0, dotMesh.material.opacity - 0.05)
      } else {
        // Gentle fade in when model has settled and hotspot is visible
        const targetInnerOpacity = 0.6
        const targetOuterOpacity = 0.15
        const targetDotOpacity = 1.0
        innerRingMesh.material.opacity = Math.min(targetInnerOpacity, innerRingMesh.material.opacity + 0.02)
        outerRingMesh.material.opacity = Math.min(targetOuterOpacity, outerRingMesh.material.opacity + 0.02)
        dotMesh.material.opacity = Math.min(targetDotOpacity, dotMesh.material.opacity + 0.02)
      }

      animationFrameRef.current = requestAnimationFrame(updateHotspot)
    }

    updateHotspot()

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [camera, isModelMoving])

  // Handle click interactions
  useEffect(() => {
    if (!scene || !hotspotRef.current) return

    const handleClick = (event) => {
      // Get mouse position
      const canvas = event.target
      const rect = canvas.getBoundingClientRect()
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      if (!camera) return

      raycasterRef.current.setFromCamera(mouseRef.current, camera)
      const intersects = raycasterRef.current.intersectObjects(scene.children, true)

      // Check if our hotspot was clicked
      for (const intersect of intersects) {
        // Check if the clicked object is part of our hotspot group
        let isOurHotspot = false
        if (intersect.object.parent === hotspotRef.current) {
          isOurHotspot = true
        } else if (intersect.object === hotspotRef.current) {
          isOurHotspot = true
        }
        
        if (isOurHotspot) {
          // Calculate screen position for tooltip
          const vector = intersect.point.clone()
          vector.project(camera)
          
          const screenPosition = {
            x: (vector.x * 0.5 + 0.5) * window.innerWidth,
            y: (-vector.y * 0.5 + 0.5) * window.innerHeight
          }

          onHotspotClick(point, screenPosition)
          break
        }
      }
    }

    const canvas = document.querySelector('canvas')
    if (canvas) {
      canvas.addEventListener('click', handleClick)
      return () => canvas.removeEventListener('click', handleClick)
    }
  }, [scene, point, onHotspotClick, camera])

  return null // This component renders directly to the 3D scene
}

export default Hotspot3D