import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const Hotspot3D = ({ point, model, scene, camera, onHotspotClick }) => {
  const hotspotRef = useRef()
  const raycasterRef = useRef(new THREE.Raycaster())
  const mouseRef = useRef(new THREE.Vector2())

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
    
    // Create 3D hotspot group with ring and center dot
    const hotspotGroup = new THREE.Group()
    
    // Outer ring - higher resolution with more segments
    const ringGeometry = new THREE.RingGeometry(ringInner, ringOuter, 32) // Increased from 16 to 32
    const ringMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xa855f7,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide
    })
    const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial)
    
    // Center dot - higher resolution
    const dotGeometry = new THREE.CircleGeometry(dotSize, 32) // Increased from 16 to 32
    const dotMaterial = new THREE.MeshBasicMaterial({ 
      color: 0xffffff, // White center
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    })
    const dotMesh = new THREE.Mesh(dotGeometry, dotMaterial)
    
    hotspotGroup.add(ringMesh)
    hotspotGroup.add(dotMesh)
    
    const hotspotMesh = hotspotGroup
    
    // Position hotspot using proxy system coordinates
    const localPosition = proxySystem.getGridPosition(point.grid[0], point.grid[1], point.grid[2])
    hotspotMesh.position.copy(localPosition)
    
    // Orient hotspot to face outward from model surface using face normal
    const faceNormal = proxySystem.getGridNormal(point.grid[0], point.grid[1], point.grid[2])
    
    // Make hotspot face the camera by aligning with the face normal
    // For flat ring/circle geometries, we need to rotate to align with the normal
    const up = new THREE.Vector3(0, 0, 1) // Default up direction for ring geometry
    const quaternion = new THREE.Quaternion()
    quaternion.setFromUnitVectors(up, faceNormal)
    hotspotMesh.setRotationFromQuaternion(quaternion)
    
    // Offset slightly outward from surface to prevent z-fighting
    const offset = faceNormal.clone().multiplyScalar(hotspotScale * 0.1)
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
      ringMesh.material.opacity = 0.8
      dotMesh.material.opacity = 1.0
    }
    
    const onMouseLeave = () => {
      hotspotMesh.scale.setScalar(1.0)
      ringMesh.material.opacity = 0.6
      dotMesh.material.opacity = 0.8
    }

    // Store hover functions for cleanup
    hotspotMesh.userData.onMouseEnter = onMouseEnter
    hotspotMesh.userData.onMouseLeave = onMouseLeave

    return () => {
      if (hotspotRef.current && model) {
        model.remove(hotspotRef.current)
        // Dispose of all geometries and materials
        ringGeometry.dispose()
        ringMaterial.dispose()
        dotGeometry.dispose()
        dotMaterial.dispose()
      }
    }
  }, [model, scene, point])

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
        if (intersect.object.userData.isHotspot && intersect.object === hotspotRef.current) {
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
  }, [scene, point, onHotspotClick])

  return null // This component renders directly to the 3D scene
}

export default Hotspot3D