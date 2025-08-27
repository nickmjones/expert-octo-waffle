import { useEffect, useState, useRef } from 'react'
import * as THREE from 'three'

const AnchorPoint = ({ point, model, camera, isRotating, onAnchorClick, onAnchorFocus }) => {
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [visible, setVisible] = useState(true)
  const [scale, setScale] = useState(1)
  const [isActive, setIsActive] = useState(false)

  // Reset active state when rotation starts
  useEffect(() => {
    if (isRotating) {
      setIsActive(false)
    }
  }, [isRotating])
  const elementRef = useRef()

  // Update anchor position and visibility
  useEffect(() => {
    if (!model || !camera || !point) return

    const updateAnchor = () => {
      const worldPosition = new THREE.Vector3()
      worldPosition.copy(point.position).applyMatrix4(model.matrixWorld)

      // Project to screen coordinates
      const screenPosition = worldPosition.clone().project(camera)
      
      const x = (screenPosition.x * 0.5 + 0.5) * window.innerWidth
      const y = (-screenPosition.y * 0.5 + 0.5) * window.innerHeight
      
      setPosition({ x, y })

      // Check if in camera frustum
      const isInFrustum = screenPosition.z > -1 && screenPosition.z < 1 && 
                         screenPosition.x >= -1 && screenPosition.x <= 1 &&
                         screenPosition.y >= -1 && screenPosition.y <= 1

      // Check if anchor is on visible face using surface normal
      let isFacingCamera = false
      if (isInFrustum && point.normal) {
        const worldNormal = point.normal.clone()
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(model.matrixWorld)
        worldNormal.applyMatrix3(normalMatrix).normalize()
        
        const viewDirection = camera.position.clone().sub(worldPosition).normalize()
        const dotProduct = worldNormal.dot(viewDirection)
        isFacingCamera = dotProduct > 0.1
      }

      setVisible(isInFrustum && isFacingCamera)

      // Keep consistent scale regardless of camera distance
      setScale(1)
    }

    const animationFrame = requestAnimationFrame(updateAnchor)
    return () => cancelAnimationFrame(animationFrame)
  })

  // Handle visibility during rotation
  useEffect(() => {
    if (isRotating && elementRef.current) {
      elementRef.current.style.opacity = '0'
      elementRef.current.style.transition = 'opacity 0.1s ease-out'
    } else if (!isRotating && visible && elementRef.current) {
      elementRef.current.style.opacity = '1'
      elementRef.current.style.transition = 'opacity 0.3s ease-in'
    }
  }, [isRotating, visible])

  const handleClick = (e) => {
    e.stopPropagation()
    setIsActive(true)
    
    // Focus camera on this anchor point first
    if (onAnchorFocus) {
      onAnchorFocus(point)
    }
    
    // Then show tooltip after a short delay
    setTimeout(() => {
      onAnchorClick(point, position)
    }, 300)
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