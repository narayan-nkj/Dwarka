import React from 'react';
import { usePortfolio } from '../state/PortfolioContext';
import { IconMinus, IconPlus, IconReset } from './Icons';

export const CameraControls: React.FC = () => {
  const {
    viewMode,
    cameraPreset,
    applyCameraPreset,
    stepZoom,
    triggerRecenter,
  } = usePortfolio();

  if (viewMode === 'profile') return null;

  return (
    <div
      className="camera-controls-wrap"
      role="toolbar"
      aria-label="Camera zoom and view presets"
    >
      <div className="camera-preset-group" role="group" aria-label="Camera presets">
        <button
          type="button"
          className="cam-preset-btn"
          aria-pressed={cameraPreset === 'island'}
          onClick={() => applyCameraPreset('island')}
          title="Island Overview (1)"
        >
          Island
        </button>
        <button
          type="button"
          className="cam-preset-btn"
          aria-pressed={cameraPreset === 'district'}
          onClick={() => applyCameraPreset('district')}
          title="District View (2)"
        >
          District
        </button>
        <button
          type="button"
          className="cam-preset-btn"
          aria-pressed={cameraPreset === 'city'}
          onClick={() => applyCameraPreset('city')}
          title="City View (3)"
        >
          City
        </button>
      </div>

      <span className="dock-separator" role="separator" aria-orientation="vertical" />

      <div className="camera-zoom-group" role="group" aria-label="Zoom controls">
        <button
          type="button"
          className="cam-icon-btn"
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={() => stepZoom(0.76)}
        >
          <IconMinus />
        </button>
        <button
          type="button"
          className="cam-icon-btn"
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={() => stepZoom(1.32)}
        >
          <IconPlus />
        </button>
        <button
          type="button"
          className="cam-icon-btn"
          aria-label="Reset camera"
          title="Reset camera (R)"
          onClick={triggerRecenter}
        >
          <IconReset />
        </button>
      </div>
    </div>
  );
};
