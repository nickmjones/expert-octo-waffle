import { ChevronLeft, ChevronRight } from 'lucide-react'

const TourNavigation = ({ currentIndex, total, onTourChange }) => {
  return (
    <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-10 transition-opacity duration-500">
      <div className="bg-white/90 backdrop-blur-sm rounded-full px-6 py-3 shadow-xl border border-gray-200/50">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => onTourChange('prev')}
            disabled={total === 0}
            className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Previous tour point"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          
          <span className="text-sm font-medium text-gray-700 min-w-12 text-center">
            {total > 0 ? `${currentIndex + 1} / ${total}` : '0 / 0'}
          </span>
          
          <button
            onClick={() => onTourChange('next')}
            disabled={total === 0}
            className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Next tour point"
          >
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default TourNavigation