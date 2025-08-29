import * as THREE from 'three'

export const centerModel = (model) => {
  const box = new THREE.Box3().setFromObject(model)
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  
  // Apply minimal scaling to make model visible at camera distance
  const maxDim = Math.max(size.x, size.y, size.z)
  const targetSize = 2.5
  const scale = targetSize / maxDim
  model.scale.setScalar(scale)
  
  // Center the scaled model
  const scaledBox = new THREE.Box3().setFromObject(model)
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3())
  
  const VERTICAL_OFFSET = 0.5
  model.position.set(
    -scaledCenter.x, 
    -scaledCenter.y + VERTICAL_OFFSET, 
    -scaledCenter.z
  )
  
  return scale
}

// Keep the old function for backwards compatibility if needed
export const centerAndScaleModel = centerModel