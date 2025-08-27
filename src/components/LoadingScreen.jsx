const LoadingScreen = () => {
  return (
    <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-20 transition-opacity duration-500">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading 3D model...</p>
      </div>
    </div>
  )
}

export default LoadingScreen