import { useEffect, useState, useRef } from 'react'

const FeatureTooltip = ({ point, position, onClose }) => {
  const [style, setStyle] = useState({})
  const animationFrameRef = useRef()

  const updatePosition = (currentPosition) => {
    if (!currentPosition) return

    // Position tooltip relative to anchor
    let left = currentPosition.x + 12
    let top = currentPosition.y - 20

    // Check if tooltip would go off the right edge
    const tooltipWidth = 200 // Approximate width
    if (left + tooltipWidth > window.innerWidth - 20) {
      // Position to the left of anchor instead
      left = currentPosition.x - tooltipWidth - 12
    }

    // Check if tooltip would go off the top or bottom edge
    const tooltipHeight = 60 // Approximate height
    if (top < 20) {
      top = 20
    } else if (top + tooltipHeight > window.innerHeight - 20) {
      top = window.innerHeight - tooltipHeight - 20
    }

    setStyle({
      left: `${left}px`,
      top: `${top}px`,
    })
  }

  useEffect(() => {
    if (position) {
      updatePosition(position)
    }
    // If no position provided, the continuous loop will track the active anchor
  }, [position])

  // Only use continuous tracking if no static position was provided
  useEffect(() => {
    // If a static position was provided, don't do dynamic tracking
    if (position) return
    
    const updateLoop = () => {
      // Find the active anchor element to get its current position
      const activeAnchor = document.querySelector('.anchor-point.anchor-active') || 
                          document.querySelector('.anchor-point[style*="scale(1.3)"]')
      
      if (activeAnchor) {
        const rect = activeAnchor.getBoundingClientRect()
        const currentPosition = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2
        }
        updatePosition(currentPosition)
      }
      
      animationFrameRef.current = requestAnimationFrame(updateLoop)
    }

    updateLoop()

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [point, position])

  return (
    <div
      className="absolute z-30 pointer-events-none transform scale-100 opacity-100 transition-all duration-200"
      style={style}
    >
      <div className="bg-white rounded-lg shadow-lg px-6 py-4 max-w-sm pointer-events-auto">
        <h6 className="text-gray-900 mb-2">{point?.header || point?.title}</h6>
        <p className="text-gray-600">{point?.subtext || point?.content}</p>
      </div>
    </div>
  )
}

export default FeatureTooltip