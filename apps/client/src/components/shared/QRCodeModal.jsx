import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { resolveApiBaseUrl } from '../../lib/runtime';

function isLoopbackHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function isPrivateIpv4(hostname) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return false;
  }

  const [a, b] = hostname.split('.').map((part) => Number(part));
  if (a === 10) {
    return true;
  }

  if (a === 192 && b === 168) {
    return true;
  }

  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }

  return false;
}

function extractPrivateIpv4(candidateText) {
  const matches = String(candidateText || '').match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [];
  return matches.find((candidate) => isPrivateIpv4(candidate)) || null;
}

function detectLanIpv4(timeoutMs = 1500) {
  if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const pc = new RTCPeerConnection({ iceServers: [] });

    const finalize = (value) => {
      if (settled) {
        return;
      }

      settled = true;
      try {
        pc.onicecandidate = null;
        pc.close();
      } catch {
        // Ignore RTCPeerConnection close errors.
      }
      resolve(value);
    };

    pc.onicecandidate = (event) => {
      const candidate = event?.candidate?.candidate || '';
      const ip = extractPrivateIpv4(candidate);
      if (ip) {
        finalize(ip);
        return;
      }

      if (!event.candidate) {
        finalize(null);
      }
    };

    pc.createDataChannel('mood-room-lan-probe');
    pc
      .createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .catch(() => finalize(null));

    setTimeout(() => finalize(null), timeoutMs);
  });
}

async function resolveShareableRoomUrl(roomUrl) {
  const raw = String(roomUrl || '').trim();
  if (!raw) {
    return raw;
  }

  try {
    const parsed = new URL(raw);
    if (!isLoopbackHost(parsed.hostname)) {
      return parsed.toString();
    }

    const configuredPublicOrigin = String(import.meta.env.VITE_PUBLIC_APP_URL || '').trim();
    if (configuredPublicOrigin) {
      try {
        const configured = new URL(configuredPublicOrigin);
        if (!isLoopbackHost(configured.hostname)) {
          parsed.protocol = configured.protocol;
          parsed.host = configured.host;
          return parsed.toString();
        }
      } catch {
        // Ignore invalid VITE_PUBLIC_APP_URL and continue fallbacks.
      }
    }

    try {
      const apiBase = resolveApiBaseUrl().replace(/\/$/, '');
      const metaResponse = await fetch(`${apiBase}/meta`, { method: 'GET' });
      if (metaResponse.ok) {
        const meta = await metaResponse.json();
        const lanOrigin = String(meta?.lanOrigin || '').trim();
        if (lanOrigin) {
          const lan = new URL(lanOrigin);
          if (!isLoopbackHost(lan.hostname)) {
            parsed.protocol = lan.protocol;
            parsed.host = lan.host;
            return parsed.toString();
          }
        }
      }
    } catch {
      // Ignore meta fetch failures and continue LAN probe fallback.
    }

    const lanIp = await detectLanIpv4();
    if (!lanIp) {
      return parsed.toString();
    }

    parsed.hostname = lanIp;
    return parsed.toString();
  } catch {
    return raw;
  }
}

export default function QRCodeModal({ isOpen, onClose, roomCode, roomUrl }) {
  const [copied, setCopied] = useState(false);
  const [resolvedRoomUrl, setResolvedRoomUrl] = useState('');

  const effectiveRoomUrl = resolvedRoomUrl || roomUrl;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let active = true;

    const resolveUrl = async () => {
      const nextUrl = await resolveShareableRoomUrl(roomUrl);
      if (active) {
        setResolvedRoomUrl(nextUrl);
      }
    };

    resolveUrl();

    return () => {
      active = false;
    };
  }, [isOpen, roomUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveRoomUrl);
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
            value={effectiveRoomUrl} 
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
