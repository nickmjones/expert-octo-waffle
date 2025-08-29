import { RotateCcw } from 'lucide-react'

const ResetViewButton = ({ isVisible, onReset }) => {
  if (!isVisible) return null

  return (
    <div className="absolute bottom-8 right-6 z-10">
      <div className="flex flex-col items-center">
        <button
          onClick={onReset}
          className="bg-white/90 backdrop-blur-sm rounded-full p-3 shadow-xl border border-gray-200/50 hover:bg-white transition-colors"
          aria-label="Reset view"
        >
          <RotateCcw className="w-5 h-5 text-gray-600" />
        </button>
        <span className="text-xs text-gray-500 mt-1">Reset</span>
      </div>
    </div>
  )
}

export default ResetViewButton