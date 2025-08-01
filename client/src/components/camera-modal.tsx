import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { X, Camera, RotateCcw, Upload } from "lucide-react";

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageData: string) => void;
  onSelectFromGallery: () => void;
}

export default function CameraModal({ isOpen, onClose, onCapture, onSelectFromGallery }: CameraModalProps) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => stopCamera();
  }, [isOpen, facingMode]);

  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError('Unable to access camera. Please check permissions.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsStreaming(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !isStreaming) return;

    const canvas = document.createElement('canvas');
    const video = videoRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      onCapture(imageData);
      onClose();
    }
  };

  const toggleCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/50 to-transparent">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClose}
          className="text-white hover:bg-white/20 rounded-full w-10 h-10 p-0"
        >
          <X size={20} />
        </Button>
        
        <h2 className="text-white font-semibold">Capture Receipt</h2>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleCamera}
          className="text-white hover:bg-white/20 rounded-full w-10 h-10 p-0"
        >
          <RotateCcw size={20} />
        </Button>
      </div>

      {/* Camera View */}
      <div className="relative w-full h-full flex items-center justify-center">
        {error ? (
          <div className="text-center text-white p-6">
            <p className="mb-4">{error}</p>
            <Button
              onClick={onSelectFromGallery}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Upload size={18} className="mr-2" />
              Select from Gallery
            </Button>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        )}

        {/* Camera overlay */}
        {isStreaming && (
          <div className="absolute inset-4 border-2 border-white/30 rounded-2xl pointer-events-none">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white rounded-tl-2xl"></div>
            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white rounded-tr-2xl"></div>
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white rounded-bl-2xl"></div>
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white rounded-br-2xl"></div>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/50 to-transparent">
        <div className="flex items-center justify-center space-x-8">
          <Button
            variant="ghost"
            size="lg"
            onClick={onSelectFromGallery}
            className="text-white hover:bg-white/20 rounded-full w-16 h-16 p-0"
          >
            <Upload size={24} />
          </Button>

          <Button
            onClick={capturePhoto}
            disabled={!isStreaming}
            className="bg-white hover:bg-gray-100 text-gray-900 rounded-full w-20 h-20 p-0 shadow-2xl disabled:opacity-50"
          >
            <Camera size={32} />
          </Button>

          <div className="w-16 h-16" /> {/* Spacer for symmetry */}
        </div>

        <p className="text-center text-white/80 text-sm mt-4">
          Tap the camera button to capture your receipt
        </p>
      </div>
    </div>
  );
}