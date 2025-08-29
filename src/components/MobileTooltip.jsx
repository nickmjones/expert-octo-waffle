import { X } from 'lucide-react'

const MobileTooltip = ({ point, onClose }) => {
  if (!point) return null

  return (
    <div className="fixed top-4 left-4 right-4 z-40">
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-4 shadow-xl border border-gray-200/50">
        <div className="flex justify-between items-start">
          <div className="flex-1 pr-3">
            <h3 className="text-gray-900 text-base font-bold mb-2">
              {point.header || point.title}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              {point.subtext || point.content}
            </p>
          </div>
          
          {/* Close button */}
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors flex-shrink-0"
            aria-label="Close tooltip"
          >
            <X className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default MobileTooltip