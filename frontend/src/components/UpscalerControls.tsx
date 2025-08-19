import React from 'react';
import './UpscalerControls.css';

interface UpscalerControlsProps {
  onUpscale: () => void;
  onDownload: () => void;
  isUpscaling: boolean;
  canUpscale: boolean;
  canDownload: boolean;
}

const UpscalerControls: React.FC<UpscalerControlsProps> = ({
  onUpscale,
  onDownload,
  isUpscaling,
  canUpscale,
  canDownload,
}) => {
  return (
    <div className="controls-container">
      <h3 className="controls-title">🎛️ Upscaler Controls</h3>
      
      <div className="button-group">
        <button
          className={`button button-primary ${(!canUpscale || isUpscaling) ? 'disabled' : ''}`}
          onClick={onUpscale}
          disabled={!canUpscale || isUpscaling}
        >
          {isUpscaling ? (
            <>
              <span className="spinner">⏳</span>
              Processing...
            </>
          ) : (
            <>
              🚀 Upscale Video
            </>
          )}
        </button>

        <button
          className={`button button-success ${!canDownload ? 'disabled' : ''}`}
          onClick={onDownload}
          disabled={!canDownload}
        >
          💾 Download Result
        </button>
      </div>

      {isUpscaling && (
        <div className="progress-container">
          <div className="progress-header">
            <span className="progress-text">Upscaling in progress...</span>
            <span className="progress-text">Processing frames</span>
          </div>
          
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: '45%' }}></div>
          </div>
          
          <div className="status-info">
            <strong>Status:</strong> Processing video frames with RealESRGAN model.
            This may take several minutes depending on video length and resolution.
          </div>
        </div>
      )}

      {!canUpscale && (
        <div className="status-info status-warning">
          <strong>Note:</strong> Please upload a video file first to enable upscaling.
        </div>
      )}

      {canDownload && (
        <div className="status-info status-success">
          <strong>Ready!</strong> Your upscaled video is ready for download.
        </div>
      )}
    </div>
  );
};

export default UpscalerControls;

