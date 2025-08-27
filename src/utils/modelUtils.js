import * as THREE from 'three'

export const centerAndScaleModel = (model, targetSize = 2.5) => {
  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  box.getSize(size)
  const center = box.getCenter(new THREE.Vector3())
  
  // Scale the model first
  const maxDim = Math.max(size.x, size.y, size.z)
  const scale = targetSize / maxDim
  model.scale.setScalar(scale)
  
  // Center the scaled model, but lift it up slightly so it appears centered in camera view
  const scaledBox = new THREE.Box3().setFromObject(model)
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3())
  const scaledSize = new THREE.Vector3()
  scaledBox.getSize(scaledSize)
  
  // Position the model higher in the viewport - adjust this value
  const VERTICAL_OFFSET = 0.5  // Increase to move model up in viewport
  model.position.set(
    -scaledCenter.x, 
    -scaledCenter.y + VERTICAL_OFFSET, 
    -scaledCenter.z
  )
  
  return scale
}