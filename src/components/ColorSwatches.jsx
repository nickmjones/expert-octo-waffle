const swatches = [
  { id: 0, name: 'Style B', color: '#5B8BFB', bgClass: 'swatch-blue' },
  { id: 1, name: 'Style C', color: '#EC4899', bgClass: 'swatch-pink' },
  { id: 2, name: 'Style A', color: '#333333', bgClass: 'bg-gray-800' }
]

const ColorSwatches = ({ currentIndex, onModelChange }) => {
  return (
    <div className="absolute left-6 bottom-8 z-10 transition-opacity duration-500">
      <div className="swatch-container">
        {swatches.map((swatch) => (
          <button
            key={swatch.id}
            onClick={() => onModelChange(swatch.id)}
            className={`
              w-12 h-12 rounded-full border-4 border-white shadow-lg 
              hover:scale-110 transition-transform duration-200
              ${swatch.bgClass}
              ${currentIndex === swatch.id ? 'ring-4 ring-purple-400' : ''}
            `}
            aria-label={swatch.name}
          />
        ))}
      </div>
    </div>
  )
}

export default ColorSwatches