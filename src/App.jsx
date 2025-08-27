import { useState, useEffect } from 'react'
import Scene3D from './components/Scene3D'
import ColorSwatches from './components/ColorSwatches'
import TourNavigation from './components/TourNavigation'
import FeatureTooltip from './components/FeatureTooltip'
import LoadingScreen from './components/LoadingScreen'
import ResetViewButton from './components/ResetViewButton'
import { useAnchorData } from './hooks/useAnchorData'

const models = [
  '/models/set_2/blue.glb',
  '/models/set_2/pink.glb', 
  '/models/set_2/black.glb'
]

function App() {
  const [currentModelIndex, setCurrentModelIndex] = useState(0)
  const [currentTourIndex, setCurrentTourIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [tooltip, setTooltip] = useState({ visible: false, point: null, position: null })
  const [cameraInfo, setCameraInfo] = useState({ hasMoved: false, resetView: null })
  
  const { tourPoints, featurePoints, loading: dataLoading } = useAnchorData()

  const currentModel = models[currentModelIndex]

  const showTooltip = (point, position) => {
    setTooltip({ visible: true, point, position })
  }

  const hideTooltip = () => {
    setTooltip({ visible: false, point: null, position: null })
  }

  const handleModelChange = (index) => {
    if (index !== currentModelIndex) {
      setCurrentModelIndex(index)
      hideTooltip()
    }
  }

  const handleTourChange = (direction) => {
    hideTooltip()
    if (direction === 'next') {
      setCurrentTourIndex((prev) => (prev + 1) % tourPoints.length)
    } else {
      setCurrentTourIndex((prev) => (prev - 1 + tourPoints.length) % tourPoints.length)
    }
  }

  const handleModelLoaded = () => {
    setIsLoading(false)
  }

  const handleCameraChange = (info) => {
    setCameraInfo(info)
  }

  const handleResetView = () => {
    if (cameraInfo.resetView) {
      cameraInfo.resetView()
      hideTooltip()
    }
  }

  // Don't render until we have anchor data
  if (dataLoading) {
    return <LoadingScreen />
  }

  return (
    <div className="h-screen relative bg-violet-200 font-sans overflow-hidden">
      {/* 3D Scene */}
      <Scene3D
        modelPath={currentModel}
        tourPoints={tourPoints}
        featurePoints={featurePoints}
        currentTourIndex={currentTourIndex}
        onModelLoaded={handleModelLoaded}
        onAnchorClick={showTooltip}
        onSceneClick={hideTooltip}
        onCameraChange={handleCameraChange}
      />

      {/* Loading Screen */}
      {isLoading && <LoadingScreen />}

      {/* UI Components */}
      {!isLoading && (
        <>
          <ColorSwatches
            currentIndex={currentModelIndex}
            onModelChange={handleModelChange}
          />
          
          <TourNavigation
            currentIndex={currentTourIndex}
            total={tourPoints.length}
            onTourChange={handleTourChange}
          />
          
          <ResetViewButton
            isVisible={cameraInfo.hasMoved}
            onReset={handleResetView}
          />
          
          {tooltip.visible && (
            <FeatureTooltip
              point={tooltip.point}
              position={tooltip.position}
              onClose={hideTooltip}
            />
          )}
        </>
      )}
    </div>
  )
}

export default App