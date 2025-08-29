import { useState, useEffect } from 'react'
import * as THREE from 'three'

export const useAnchorData = () => {
  const [tourPoints, setTourPoints] = useState([])
  const [featurePoints, setFeaturePoints] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadAnchorData = async () => {
      try {
        const response = await fetch('/anchors.json')
        const data = await response.json()
        
        const processedTourPoints = data.tourPoints.map(p => ({
          pos: p.pos ? new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]) : null,
          target: p.target ? new THREE.Vector3(p.target[0], p.target[1], p.target[2]) : null,
          grid: p.grid ? p.grid : null,
          featureIndex: p.featureIndex
        }))
        
        const processedFeaturePoints = data.featurePoints.map(p => ({
          // Support both old "position" format and new "grid" format
          position: p.position ? 
            new THREE.Vector3(p.position[0], p.position[1], p.position[2]) : null,
          grid: p.grid ? p.grid : null, // [x, y, z] grid coordinates
          normal: p.normal ? new THREE.Vector3(p.normal[0], p.normal[1], p.normal[2]) : new THREE.Vector3(0, 0, 1),
          // Updated to use header/subtext instead of title/content
          title: p.header || p.title, // Backward compatibility
          content: p.subtext || p.content, // Backward compatibility
          header: p.header,
          subtext: p.subtext
        }))

        setTourPoints(processedTourPoints)
        setFeaturePoints(processedFeaturePoints)
      } catch (error) {
        console.error('Failed to load anchor data:', error)
      } finally {
        setLoading(false)
      }
    }

    loadAnchorData()
  }, [])

  return { tourPoints, featurePoints, loading }
}