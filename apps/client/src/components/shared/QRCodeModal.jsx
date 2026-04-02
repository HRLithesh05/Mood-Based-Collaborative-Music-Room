import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';

export default function QRCodeModal({ isOpen, onClose, roomCode, roomUrl }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className="glass-card p-8 md:p-12 rounded-xl max-w-md w-[92%] glow-secondary relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface transition-colors"
          aria-label="Close"
        >
          <span className="material-symbols-outlined">close</span>
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <h2 className="font-headline text-2xl font-bold text-white mb-2">
            Share Room
          </h2>
          <p className="text-on-surface-variant text-sm">
            Scan QR code or share the room code
          </p>
        </div>

        {/* QR Code */}
        <div className="bg-white p-6 rounded-lg mb-6 flex justify-center">
          <QRCodeSVG 
            value={roomUrl} 
            size={200}
            level="H"
            includeMargin={true}
          />
        </div>

        {/* Room Code Display */}
        <div className="bg-surface-container-highest rounded-lg p-4 mb-4 text-center">
          <p className="text-on-surface-variant text-xs uppercase tracking-widest mb-2">
            Room Code
          </p>
          <p className="font-headline text-3xl font-black text-secondary tracking-[0.5rem]">
            {roomCode}
          </p>
        </div>

        {/* Copy Link Button */}
        <button
          onClick={handleCopy}
          className="w-full bg-surface-container-highest border border-secondary/30 text-secondary font-headline font-bold py-4 rounded-full hover:bg-secondary/10 transition-all flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined">
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </div>
  );
}
