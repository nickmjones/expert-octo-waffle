import { useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, Palette } from 'lucide-react'

const MobileNavigation = ({ 
  currentTourIndex, 
  totalTourPoints, 
  onTourChange, 
  onReset, 
  showResetButton,
  currentModelIndex,
  models,
  onModelChange,
  isModelLoading,
  loadingModelIndex
}) => {
  const [isColorTrayOpen, setIsColorTrayOpen] = useState(false)

  const toggleColorTray = () => {
    setIsColorTrayOpen(!isColorTrayOpen)
  }

  const handleModelSelect = (index) => {
    onModelChange(index)
    setIsColorTrayOpen(false) // Close tray after selection
  }

  return (
    <>
      {/* Main mobile navigation bar */}
      <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-20">
        <div className="bg-white/90 backdrop-blur-sm rounded-full px-3 py-2 shadow-xl border border-gray-200/50">
          <div className="flex items-center space-x-3">
            
            {/* Reset Button */}
            {showResetButton && (
              <button
                onClick={onReset}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
                aria-label="Reset view"
              >
                <RotateCcw className="w-4 h-4 text-gray-600" />
              </button>
            )}

            {/* Tour Navigation */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => onTourChange('prev')}
                disabled={totalTourPoints === 0}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Previous tour point"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              
              <button
                onClick={() => onTourChange('next')}
                disabled={totalTourPoints === 0}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Next tour point"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>

            {/* Color Picker Button */}
            <button
              onClick={toggleColorTray}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isColorTrayOpen 
                  ? 'bg-blue-100 text-blue-600' 
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
              }`}
              aria-label="Color options"
            >
              <Palette className="w-4 h-4" />
            </button>

          </div>
        </div>
      </div>

      {/* Color Selection Tray */}
      {isColorTrayOpen && (
        <div className="fixed bottom-16 left-1/2 transform -translate-x-1/2 z-30">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-4 shadow-xl border border-gray-200/50">
            <div className="flex space-x-3">
              {models.map((modelPath, index) => {
                const isLoading = isModelLoading && loadingModelIndex === index
                const isActive = currentModelIndex === index
                
                // Extract color from model path for styling
                const getColorClass = (path) => {
                  if (path.includes('blue')) return 'bg-blue-500'
                  if (path.includes('pink')) return 'bg-pink-500' 
                  if (path.includes('black')) return 'bg-gray-800'
                  return 'bg-gray-400'
                }

                return (
                  <button
                    key={index}
                    onClick={() => handleModelSelect(index)}
                    disabled={isLoading}
                    className={`w-12 h-12 rounded-full border-2 transition-all duration-300 ${
                      isActive 
                        ? 'border-white shadow-lg scale-110' 
                        : 'border-gray-300 hover:border-gray-400 hover:scale-105'
                    } ${getColorClass(modelPath)} ${
                      isLoading ? 'animate-pulse' : ''
                    }`}
                    aria-label={`Select ${modelPath.includes('blue') ? 'blue' : modelPath.includes('pink') ? 'pink' : 'black'} model`}
                  >
                    {isLoading && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Backdrop to close tray */}
      {isColorTrayOpen && (
        <div 
          className="fixed inset-0 z-10" 
          onClick={() => setIsColorTrayOpen(false)}
        />
      )}
    </>
  )
}

export default MobileNavigation