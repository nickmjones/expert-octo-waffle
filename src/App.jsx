import { useState, useEffect } from 'react'
import Scene3D from './components/Scene3D'
import ColorSwatches from './components/ColorSwatches'
import TourNavigation from './components/TourNavigation'
import MobileNavigation from './components/MobileNavigation'
import FeatureTooltip from './components/FeatureTooltip'
import MobileTooltip from './components/MobileTooltip'
import LoadingScreen from './components/LoadingScreen'
import ResetViewButton from './components/ResetViewButton'
import { useAnchorData } from './hooks/useAnchorData'

// Model configurations - can switch between compressed and original
const USE_COMPRESSED = true // Toggle this to test compressed vs original
const DEBUG_MODE = true // Toggle this to enable coordinate finding

const models = USE_COMPRESSED ? [
  '/models/comped/blue_webp_768.glb',
  '/models/comped/pink_webp_768.glb', 
  '/models/comped/black_webp_768.glb'
] : [
  '/models/set_2/blue.glb',
  '/models/set_2/pink.glb', 
  '/models/set_2/black.glb'
]

function App() {
  const [currentModelIndex, setCurrentModelIndex] = useState(0)
  const [currentTourIndex, setCurrentTourIndex] = useState(-1) // Start at -1 to prevent auto-navigation
  const [isLoading, setIsLoading] = useState(true) // Initial app loading
  const [isModelLoading, setIsModelLoading] = useState(false) // Model switching loading
  const [loadingModelIndex, setLoadingModelIndex] = useState(0) // Track which model is loading
  const [loadingProgress, setLoadingProgress] = useState({ loaded: 0, total: 0, currentAsset: '' })
  const [tooltip, setTooltip] = useState({ visible: false, point: null, position: null })
  const [cameraInfo, setCameraInfo] = useState({ hasMoved: false, resetView: null })
  const [isMobile, setIsMobile] = useState(false)
  
  const { tourPoints, featurePoints, loading: dataLoading } = useAnchorData()

  // Responsive breakpoint detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768) // md breakpoint
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const currentModel = models[currentModelIndex]

  const showTooltip = (point, position) => {
    setTooltip({ visible: true, point, position })
  }

  const hideTooltip = () => {
    setTooltip({ visible: false, point: null, position: null })
  }

  const handleModelChange = (index) => {
    if (index !== currentModelIndex) {
      setLoadingModelIndex(index) // Track which model is being loaded  
      setCurrentModelIndex(index)
      hideTooltip()
    }
  }

  const handleTourChange = (direction) => {
    hideTooltip()
    if (direction === 'next') {
      setCurrentTourIndex((prev) => prev < 0 ? 0 : (prev + 1) % tourPoints.length)
    } else {
      setCurrentTourIndex((prev) => prev < 0 ? tourPoints.length - 1 : (prev - 1 + tourPoints.length) % tourPoints.length)
    }
  }

  const handleLoadingStart = () => {
    setIsModelLoading(true)
  }

  const handleModelLoaded = () => {
    setIsLoading(false)
    setIsModelLoading(false)
    
    // Force hotspot update after model change (excluding first load)
    if (!isLoading && cameraInfo.forceHotspotUpdate) {
      setTimeout(() => {
        console.log('Triggering hotspot update after model change')
        cameraInfo.forceHotspotUpdate()
      }, 100) // Small delay to ensure hotspots are mounted
    }
  }

  const handleCameraChange = (info) => {
    setCameraInfo(info)
  }

  const handleLoadingProgress = (progress) => {
    setLoadingProgress(progress)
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
    <div className="h-screen relative font-sans overflow-hidden bg-sky-100 text-white">
      {/* 3D Scene */}
      <Scene3D
        modelPath={currentModel}
        allModelPaths={models}
        tourPoints={tourPoints}
        featurePoints={featurePoints}
        currentTourIndex={currentTourIndex}
        onModelLoaded={handleModelLoaded}
        onLoadingStart={handleLoadingStart}
        onAnchorClick={showTooltip}
        onSceneClick={hideTooltip}
        onCameraChange={handleCameraChange}
        onLoadingProgress={handleLoadingProgress}
        debugMode={DEBUG_MODE}
      />

      {/* Loading Screen */}
      {isLoading && <LoadingScreen progress={loadingProgress} />}

      {/* Responsive Navigation */}
      {!isLoading && (
        <>
          {isMobile ? (
            // Mobile: Consolidated navigation with color tray
            <MobileNavigation
              currentTourIndex={currentTourIndex}
              totalTourPoints={tourPoints.length}
              onTourChange={handleTourChange}
              onReset={handleResetView}
              showResetButton={cameraInfo.hasMoved}
              currentModelIndex={currentModelIndex}
              models={models}
              onModelChange={handleModelChange}
              isModelLoading={isModelLoading}
              loadingModelIndex={loadingModelIndex}
            />
          ) : (
            // Desktop: Separate components
            <>
              <ColorSwatches
                currentIndex={currentModelIndex}
                loadingIndex={isModelLoading ? loadingModelIndex : null}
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
            </>
          )}
          
          {tooltip.visible && (
            <>
              {isMobile ? (
                <MobileTooltip
                  point={tooltip.point}
                  onClose={hideTooltip}
                />
              ) : (
                <FeatureTooltip
                  point={tooltip.point}
                  position={tooltip.position}
                  onClose={hideTooltip}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

export default App