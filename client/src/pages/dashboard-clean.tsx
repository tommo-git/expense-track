import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Trash2, CheckCircle, Clock, XCircle } from "lucide-react";
import CameraModal from "@/components/camera-modal";
import ReceiptModal from "@/components/receipt-modal";
import MultipleUploadModal from "@/components/multiple-upload-modal";
import BottomNav from "@/components/bottom-nav";

interface Receipt {
  id: string;
  merchant: string;
  date: string;
  time: string;
  gross: number;
  net: number;
  vat: number;
  category: string;
  currency: string;
  imgUrl: string;
  status: string;
}

interface WeekData {
  isoWeek: string;
  receipts: Receipt[];
  summary: {
    totalGross: number;
    count: number;
  };
}

export default function Dashboard() {
  const [showCamera, setShowCamera] = useState(false);
  const [showMultipleUpload, setShowMultipleUpload] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [selectedWeek, setSelectedWeek] = useState("current");
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const queryClient = useQueryClient();

  const getCurrentWeek = () => {
    const now = new Date();
    const year = now.getFullYear();
    const start = new Date(year, 0, 1);
    const days = Math.floor((now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil((days + start.getDay() + 1) / 7);
    return `${year}-W${weekNumber.toString().padStart(2, '0')}`;
  };

  const { data: weekData, isLoading } = useQuery<WeekData>({
    queryKey: ["/api/weeks", getCurrentWeek()],
    queryFn: async () => {
      const response = await fetch(`/api/weeks/${getCurrentWeek()}`);
      if (!response.ok) throw new Error('Failed to fetch week data');
      return response.json();
    },
  });

  const { data: allReceipts, isLoading: isLoadingAll } = useQuery<Receipt[]>({
    queryKey: ["/api/receipts"],
    queryFn: async () => {
      const response = await fetch('/api/receipts');
      if (!response.ok) throw new Error('Failed to fetch receipts');
      return response.json();
    },
    enabled: selectedWeek === "all",
  });

  const uploadMutation = useMutation({
    mutationFn: async (imageData: string) => {
      // Convert data URL to blob
      const response = await fetch(imageData);
      const blob = await response.blob();
      
      const formData = new FormData();
      formData.append('image', blob, 'receipt.jpg');
      
      const uploadResponse = await fetch('/api/receipts', {
        method: 'POST',
        body: formData,
      });
      
      if (!uploadResponse.ok) throw new Error('Upload failed');
      return uploadResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weeks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/receipts"] });
    },
  });

  const deleteReceiptMutation = useMutation({
    mutationFn: async (receiptId: string) => {
      const response = await fetch(`/api/receipts/${receiptId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Delete failed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weeks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/receipts"] });
    },
  });

  const handleCameraCapture = (imageData: string) => {
    uploadMutation.mutate(imageData);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageData = event.target?.result as string;
      uploadMutation.mutate(imageData);
    };
    reader.readAsDataURL(file);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processed':
        return <CheckCircle size={16} className="text-green-600" />;
      case 'processing':
        return <Clock size={16} className="text-amber-600" />;
      case 'failed':
        return <XCircle size={16} className="text-red-600" />;
      default:
        return null;
    }
  };

  const getReceiptsToShow = () => {
    if (selectedWeek === "all") {
      return allReceipts || [];
    }
    return weekData?.receipts || [];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 pb-20" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
      <div className="max-w-md mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">💰 Expenses</h1>
          <p className="text-gray-600">Smart receipt management</p>
        </div>

        {/* Week Summary */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-6 mb-6">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6 mb-6">
            <div className="text-center bg-gradient-to-br from-blue-50/60 to-indigo-50/60 backdrop-blur-sm rounded-2xl p-4 border border-blue-100/40">
              <p className="text-3xl font-semibold text-gray-900 tracking-tight">
                {formatCurrency(weekData?.summary.totalGross || 0)}
              </p>
              <p className="text-sm text-gray-600 font-medium">Total Spent</p>
            </div>
            <div className="text-center bg-gradient-to-br from-green-50/60 to-emerald-50/60 backdrop-blur-sm rounded-2xl p-4 border border-green-100/40">
              <p className="text-3xl font-semibold text-gray-900 tracking-tight">
                {weekData?.summary.count || 0}
              </p>
              <p className="text-sm text-gray-600 font-medium">Receipts</p>
            </div>
          </div>
        )}

        {/* Receipts List */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Receipts</h2>
          <Select value={selectedWeek} onValueChange={setSelectedWeek}>
            <SelectTrigger className="w-36 bg-white/80 backdrop-blur-sm border-gray-200/50 rounded-xl h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white/95 backdrop-blur-xl border-gray-200/50 rounded-2xl">
              <SelectItem value="current" className="rounded-xl">This Week</SelectItem>
              <SelectItem value="all" className="rounded-xl">All Receipts</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading || isLoadingAll ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {getReceiptsToShow().map((receipt) => (
              <div
                key={receipt.id}
                className="bg-white/70 backdrop-blur-xl rounded-2xl shadow-sm border border-gray-200/40 p-5 hover:bg-white/80 transition-all duration-200 active:scale-[0.98]"
              >
                <div className="flex items-center space-x-4">
                  <div 
                    className="w-14 h-14 bg-gradient-to-br from-gray-50 to-gray-100/80 rounded-2xl flex items-center justify-center overflow-hidden cursor-pointer shadow-sm border border-gray-200/30"
                    onClick={() => setSelectedReceipt(receipt)}
                  >
                    {receipt.status === 'processing' ? (
                      <Clock size={20} className="text-gray-400 animate-pulse" />
                    ) : (
                      <img 
                        src={receipt.imgUrl} 
                        alt="Receipt thumbnail" 
                        className="w-full h-full object-cover rounded-2xl" 
                      />
                    )}
                  </div>
                  
                  <div 
                    className="flex-1 cursor-pointer" 
                    onClick={() => setSelectedReceipt(receipt)}
                  >
                    <h3 className="font-semibold text-gray-900 text-lg">{receipt.merchant}</h3>
                    <p className="text-sm text-gray-600 font-medium">
                      {new Date(receipt.date).toLocaleDateString()} • {receipt.time}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-2 py-0.5 bg-gray-100/80 text-gray-700 text-xs font-medium rounded-full capitalize">
                        {receipt.category}
                      </span>
                      {receipt.status === 'processing' && (
                        <span className="text-xs text-amber-600 font-medium">Processing...</span>
                      )}
                      {receipt.status === 'failed' && (
                        <span className="text-xs text-red-600 font-medium">Failed</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <p className="font-semibold text-gray-900 text-lg">
                      {formatCurrency(receipt.gross)}
                    </p>
                    <div className="flex items-center justify-end mt-2 gap-2">
                      {getStatusIcon(receipt.status)}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50/80 rounded-full"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-white/95 backdrop-blur-xl border-gray-200/50 rounded-2xl">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-gray-900 font-semibold">Delete Receipt</AlertDialogTitle>
                            <AlertDialogDescription className="text-gray-600">
                              Are you sure you want to delete this receipt from {receipt.merchant}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteReceiptMutation.mutate(receipt.id)}
                              className="bg-red-600 hover:bg-red-700 rounded-xl"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {getReceiptsToShow().length === 0 && (
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200/80 rounded-3xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
                  <i className="fas fa-receipt text-gray-400 text-2xl"></i>
                </div>
                <p className="text-gray-600 font-medium text-lg">No receipts yet</p>
                <p className="text-sm text-gray-500 mt-1">Tap the camera button to add your first receipt</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Action Buttons */}
      <div className="fixed bottom-28 right-6 z-30 flex flex-col gap-4">
        <Button
          className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-2xl shadow-2xl backdrop-blur-xl border border-white/20 active:scale-95 transition-all duration-200"
          onClick={() => setShowMultipleUpload(true)}
          title="Upload multiple receipts"
        >
          <i className="fas fa-images text-xl"></i>
        </Button>
        <Button
          className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-2xl shadow-2xl backdrop-blur-xl border border-white/20 active:scale-95 transition-all duration-200"
          onClick={() => setShowCamera(true)}
          title="Take photo"
        >
          <i className="fas fa-camera text-xl"></i>
        </Button>
      </div>

      {/* Hidden file input */}
      <input
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        id="file-input"
      />

      {/* Modals */}
      <CameraModal
        isOpen={showCamera}
        onClose={() => setShowCamera(false)}
        onCapture={handleCameraCapture}
        onSelectFromGallery={() => document.getElementById('file-input')?.click()}
      />

      {selectedReceipt && (
        <ReceiptModal
          receipt={selectedReceipt}
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          onSave={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/weeks"] });
            queryClient.invalidateQueries({ queryKey: ["/api/receipts"] });
            setSelectedReceipt(null);
          }}
        />
      )}

      <MultipleUploadModal
        isOpen={showMultipleUpload}
        onClose={() => setShowMultipleUpload(false)}
      />

      <BottomNav />

      {/* Offline Notification */}
      {isOffline && (
        <div className="fixed bottom-24 left-4 right-4 bg-gray-900/95 backdrop-blur-xl text-white p-4 rounded-2xl shadow-2xl z-50 border border-gray-700/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
              <i className="fas fa-wifi-slash text-orange-400"></i>
            </div>
            <div className="flex-1">
              <p className="font-semibold">You're offline</p>
              <p className="text-sm text-gray-300">Photos will sync when you're back online</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}