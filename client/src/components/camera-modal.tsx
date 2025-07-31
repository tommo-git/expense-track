import { useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCamera } from "@/hooks/use-camera";
import { useToast } from "@/hooks/use-toast";

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onSelectFromGallery: () => void;
}

export default function CameraModal({ isOpen, onClose, onCapture, onSelectFromGallery }: CameraModalProps) {
  const { toast } = useToast();
  const {
    isStreaming,
    error,
    flashEnabled,
    videoRef,
    capturePhoto,
    switchCamera,
    toggleFlash,
    openCamera,
    closeCamera,
  } = useCamera();

  useEffect(() => {
    if (isOpen) {
      openCamera();
    } else {
      closeCamera();
    }
    
    return () => closeCamera();
  }, [isOpen, openCamera, closeCamera]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Camera Error",
        description: error,
        variant: "destructive",
      });
    }
  }, [error, toast]);

  const handleCapture = async () => {
    try {
      const blob = await capturePhoto();
      if (blob) {
        const file = new File([blob], `receipt-${Date.now()}.jpg`, { type: 'image/jpeg' });
        onCapture(file);
      } else {
        toast({
          title: "Capture Failed",
          description: "Failed to capture photo. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Capture error:", error);
      toast({
        title: "Capture Failed",
        description: "Failed to capture photo. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleGallerySelect = () => {
    onSelectFromGallery();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="p-0 max-w-full max-h-full h-screen w-screen bg-black border-0">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 text-white z-10">
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20 p-2"
              onClick={onClose}
            >
              <i className="fas fa-times text-2xl"></i>
            </Button>
            <h2 className="text-lg font-medium">Capture Receipt</h2>
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/20 p-2"
              onClick={toggleFlash}
            >
              <i className={`fas fa-bolt text-lg ${flashEnabled ? 'text-yellow-400' : ''}`}></i>
            </Button>
          </div>
          
          {/* Camera View */}
          <div className="flex-1 relative">
            {error ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-white">
                  <i className="fas fa-exclamation-triangle text-4xl mb-4"></i>
                  <p className="text-lg mb-2">Camera Unavailable</p>
                  <p className="text-sm text-white/80">{error}</p>
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover camera-stream"
                  autoPlay
                  playsInline
                  muted
                />
                
                {/* Camera Overlay */}
                <div className="absolute inset-0 pointer-events-none camera-overlay">
                  <div className="h-full flex items-center justify-center">
                    <div className="w-80 h-48 border-2 border-white/50 rounded-lg relative">
                      {/* Corner indicators */}
                      <div className="absolute -top-2 -left-2 w-6 h-6 border-t-2 border-l-2 border-white"></div>
                      <div className="absolute -top-2 -right-2 w-6 h-6 border-t-2 border-r-2 border-white"></div>
                      <div className="absolute -bottom-2 -left-2 w-6 h-6 border-b-2 border-l-2 border-white"></div>
                      <div className="absolute -bottom-2 -right-2 w-6 h-6 border-b-2 border-r-2 border-white"></div>
                    </div>
                  </div>
                  <div className="absolute bottom-20 left-0 right-0 text-center">
                    <p className="text-white text-sm">Position receipt within the frame</p>
                  </div>
                </div>
              </>
            )}
          </div>
          
          {/* Controls */}
          <div className="p-6 flex items-center justify-center space-x-8">
            <Button
              variant="ghost"
              size="lg"
              className="w-12 h-12 bg-white/20 hover:bg-white/30 rounded-lg text-white"
              onClick={handleGallerySelect}
            >
              <i className="fas fa-images text-xl"></i>
            </Button>
            
            <Button
              size="lg"
              className="w-16 h-16 bg-white hover:bg-gray-100 text-receipt-primary rounded-full shadow-lg"
              onClick={handleCapture}
              disabled={!isStreaming}
            >
              <i className="fas fa-camera text-2xl"></i>
            </Button>
            
            <Button
              variant="ghost"
              size="lg"
              className="w-12 h-12 bg-white/20 hover:bg-white/30 rounded-lg text-white"
              onClick={switchCamera}
            >
              <i className="fas fa-sync-alt text-xl"></i>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
