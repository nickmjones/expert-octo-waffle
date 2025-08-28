import { useState, useEffect } from 'react'

const LoadingScreen = ({ progress = { loaded: 0, total: 0, currentAsset: '' } }) => {
  const [currentMessage, setCurrentMessage] = useState(() => 
    Math.floor(Math.random() * 8) // Start with random message
  )
  
  const loadingMessages = [
    "Checking under the couch...",
    "Sniffing around the backyard...",
    "Looking behind the treats cabinet...",
    "Searching the favorite nap spot...",
    "Checking the neighbor's yard...",
    "Following mysterious paw prints...",
    "Investigating suspicious rustling sounds...",
    "Waiting by the food bowl just in case..."
  ]

  // Cycle through messages every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMessage((prev) => (prev + 1) % loadingMessages.length)
    }, 2000)

    return () => clearInterval(interval)
  }, [loadingMessages.length])

  return (
    <div className="absolute inset-0 bg-neutral-50 bg-opacity-95 flex items-center justify-center z-20 transition-opacity duration-500">
      <div className="text-center">
        {/* Progress bar */}
        <div className="w-64 bg-neutral-200 rounded-full h-2 mb-4">
          <div 
            className="bg-purple-600 h-2 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${Math.min(progress.loaded || 0, 100)}%` }}
          ></div>
        </div>

        {/* Fun loading text */}
        <p className="text-gray-600 transition-opacity duration-300">
          {loadingMessages[currentMessage]}
        </p>
      </div>
    </div>
  )
}

export default LoadingScreen