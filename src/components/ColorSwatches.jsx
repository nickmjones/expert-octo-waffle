const swatches = [
  { id: 0, name: 'Orange & Navy', color: '#5B8BFB', bgClass: 'swatch-blue' },
  { id: 1, name: 'Pink & Magenta', color: '#EC4899', bgClass: 'swatch-pink' },
  { id: 2, name: 'Black', color: '#333333', bgClass: 'bg-gray-800' }
]

const ColorSwatches = ({ currentIndex, loadingIndex, onModelChange }) => {
  const currentSwatch = swatches[currentIndex]
  
  return (
    <div className="absolute left-6 bottom-8 z-10 transition-opacity duration-500">
      {/* Color label */}
      <div className="mb-3">
        <p className="text-sm font-medium text-neutral-700">
          {currentSwatch?.name || 'Color'}
        </p>
      </div>
      
      {/* Color swatches */}
      <div className="swatch-container">
        {swatches.map((swatch) => (
          <div key={swatch.id} className="relative">
            <button
              onClick={() => onModelChange(swatch.id)}
              disabled={loadingIndex !== null && loadingIndex !== swatch.id}
              className={`
                w-12 h-12 rounded-full border-4 border-white shadow-lg 
                hover:scale-110 transition-transform duration-200
                ${swatch.bgClass}
                ${currentIndex === swatch.id && loadingIndex === null ? 'ring-4 ring-purple-400' : ''}
                ${loadingIndex !== null && loadingIndex !== swatch.id ? 'opacity-50' : ''}
              `}
              aria-label={swatch.name}
            />
            
            {/* Loading ring animation */}
            {loadingIndex === swatch.id && (
              <div className="absolute inset-0 w-12 h-12">
                <div className="w-full h-full rounded-full border-4 border-transparent border-t-purple-400 animate-spin" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export default ColorSwatches