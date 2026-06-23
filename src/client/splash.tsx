import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';

export const Splash = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] bg-gray-900 border-4 border-gray-700 font-mono text-white p-6 w-full h-full">
      <h1 className="text-4xl font-bold text-blue-500 mb-2">STAR SURVIVOR</h1>
      <button
        className="mt-6 px-8 py-4 text-xl font-bold bg-blue-600 hover:bg-blue-500 rounded shadow-lg cursor-pointer"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        PLAY FULLSCREEN
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
