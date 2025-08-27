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
          pos: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
          target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
          featureIndex: p.featureIndex
        }))
        
        const processedFeaturePoints = data.featurePoints.map(p => ({
          position: new THREE.Vector3(p.position[0], p.position[1], p.position[2]),
          normal: p.normal ? new THREE.Vector3(p.normal[0], p.normal[1], p.normal[2]) : new THREE.Vector3(0, 0, 1),
          title: p.title,
          content: p.content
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