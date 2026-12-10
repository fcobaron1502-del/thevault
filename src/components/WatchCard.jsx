import { useState, memo } from 'react'
import { Watch } from 'lucide-react'
import { usePhotoUrl } from '../lib/photos'

function WatchCard({ watch, index, onOpen }) {
  const imageSrc = usePhotoUrl(watch.image)
  const [failedSrc, setFailedSrc] = useState(null)
  const showImage = imageSrc && failedSrc !== imageSrc
  const meta = [watch.ref && `Ref. ${watch.ref}`, watch.year].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      className="card"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
      onClick={() => onOpen(watch.id)}
      aria-label={`${watch.brand} ${watch.model}${meta ? `, ${meta}` : ''}`}
    >
      <div className="card-media">
        {showImage ? (
          <img
            className="card-img"
            src={imageSrc}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(imageSrc)}
          />
        ) : (
          <div className="placeholder" aria-hidden="true">
            <Watch size={40} strokeWidth={1} />
            <span className="placeholder-label">No photo yet</span>
          </div>
        )}
      </div>
      <div className="card-body" aria-hidden="true">
        <div className="card-brand">{watch.brand}</div>
        <div className="card-model">{watch.model}</div>
        {meta && <div className="card-meta">{meta}</div>}
      </div>
    </button>
  )
}

export default memo(WatchCard)
