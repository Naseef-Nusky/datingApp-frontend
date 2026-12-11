import { useState, useEffect, useCallback } from 'react';
import { FaTimes, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { photoSrc } from '../utils/mediaUrl';

const ProfilePhotoViewer = ({ isOpen, onClose, photos, initialIndex = 0, profileName }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [loaded, setLoaded] = useState(false);

  const totalPhotos = photos?.length || 0;
  const currentPhoto = photos?.[currentIndex];
  const photoUrl = photoSrc(currentPhoto);

  const preloadAround = useCallback(
    (index) => {
      if (!photos?.length) return;
      [index, index + 1, index - 1, index + 2].forEach((i) => {
        const idx = ((i % totalPhotos) + totalPhotos) % totalPhotos;
        const src = photoSrc(photos[idx]);
        if (!src) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    },
    [photos, totalPhotos]
  );

  useEffect(() => {
    if (isOpen && initialIndex != null) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  useEffect(() => {
    if (!isOpen) return;
    setLoaded(false);
    preloadAround(currentIndex);
  }, [isOpen, currentIndex, preloadAround]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyPress = (e) => {
      if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : totalPhotos - 1));
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => (prev < totalPhotos - 1 ? prev + 1 : 0));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isOpen, totalPhotos, onClose]);

  if (!isOpen || !photos || photos.length === 0) return null;

  const handlePrevious = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : totalPhotos - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < totalPhotos - 1 ? prev + 1 : 0));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-95 z-50 flex items-center justify-center">
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-white hover:text-gray-300 z-20 bg-black bg-opacity-50 rounded-full p-3 transition hover:bg-opacity-70"
        aria-label="Close"
      >
        <FaTimes size={24} />
      </button>

      <div className="relative w-full h-full flex items-center justify-center p-4">
        {totalPhotos > 1 && (
          <button
            onClick={handlePrevious}
            className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white hover:text-gray-300 z-20 bg-black bg-opacity-50 rounded-full p-4 transition hover:bg-opacity-70"
            aria-label="Previous photo"
          >
            <FaChevronLeft size={24} />
          </button>
        )}

        <div className="flex items-center justify-center w-full h-full relative">
          {!loaded && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-10 h-10 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            </div>
          )}
          <img
            key={photoUrl}
            src={photoUrl}
            alt={`${profileName || 'Profile'} photo ${currentIndex + 1}`}
            className={`max-w-full max-h-full object-contain transition-opacity duration-200 ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
            decoding="async"
            fetchPriority="high"
            onLoad={() => setLoaded(true)}
            onError={(e) => {
              setLoaded(true);
              e.target.src = 'https://via.placeholder.com/800x600?text=Photo+Not+Available';
            }}
          />
        </div>

        {totalPhotos > 1 && (
          <button
            onClick={handleNext}
            className="absolute right-4 top-1/2 transform -translate-y-1/2 text-white hover:text-gray-300 z-20 bg-black bg-opacity-50 rounded-full p-4 transition hover:bg-opacity-70"
            aria-label="Next photo"
          >
            <FaChevronRight size={24} />
          </button>
        )}
      </div>

      {totalPhotos > 1 && (
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-white bg-black bg-opacity-50 rounded-full px-4 py-2 text-sm font-semibold z-20">
          {currentIndex + 1} / {totalPhotos}
        </div>
      )}

      {totalPhotos > 1 && totalPhotos <= 10 && (
        <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 flex items-center space-x-2 z-20">
          {photos.map((photo, index) => {
            const thumbUrl = photoSrc(photo);
            const nearby = Math.abs(index - currentIndex) <= 1;
            return (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-12 h-12 rounded overflow-hidden border-2 transition ${
                  index === currentIndex
                    ? 'border-white scale-110'
                    : 'border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                <img
                  src={thumbUrl}
                  alt={`Thumbnail ${index + 1}`}
                  className="w-full h-full object-cover"
                  loading={nearby ? 'eager' : 'lazy'}
                  decoding="async"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProfilePhotoViewer;
