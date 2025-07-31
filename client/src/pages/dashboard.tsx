import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, getCategoryColor, getUserInitials } from "@/lib/utils";
import CameraModal from "@/components/camera-modal";
import ReceiptModal from "@/components/receipt-modal";
import BottomNav from "@/components/bottom-nav";
import MultipleUploadModal from "@/components/multiple-upload-modal";
import { Trash2 } from "lucide-react";

interface Receipt {
  id: string;
  merchant: string;
  date: string;
  time: string;
  net: string;
  vat: string;
  gross: string;
  currency: string;
  category: string;
  status: "processing" | "processed" | "failed";
  imgUrl: string;
}

interface WeekData {
  isoWeek: string;
  receipts: Receipt[];
  summary: {
    totalGross: number;
    count: number;
    categoryTotals: Record<string, number>;
  };
  workbook?: {
    id: string;
    fileUrl: string;
  };
}

function getCurrentISOWeek(): string {
  const now = new Date();
  const year = now.getFullYear();
  const startDate = new Date(year, 0, 1);
  const days = Math.floor((now.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000));
  const week = Math.ceil((days + startDate.getDay() + 1) / 7);
  return `${year}-W${week.toString().padStart(2, "0")}`;
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [selectedWeek, setSelectedWeek] = useState("current");
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [showMultipleUpload, setShowMultipleUpload] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const currentWeek = getCurrentISOWeek();

  // Network status monitoring
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const { data: weekData, isLoading } = useQuery<WeekData>({
    queryKey: ["/api/weeks", selectedWeek === "current" ? currentWeek : selectedWeek],
    enabled: selectedWeek !== "all",
  });

  const { data: allReceipts, isLoading: isLoadingAll } = useQuery<Receipt[]>({
    queryKey: ["/api/receipts"],
    enabled: selectedWeek === "all",
  });

  const uploadReceiptMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      const response = await fetch('/api/receipts', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weeks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/receipts"] });
      toast({
        title: "Receipt Uploaded",
        description: "Your receipt is being processed...",
      });
    },
    onError: (error) => {
      console.error("Upload error:", error);
      toast({
        title: "Upload Failed",
        description: "Failed to upload receipt. Please try again.",
        variant: "destructive",
      });
    },
  });

  const downloadWorkbookMutation = useMutation({
    mutationFn: async (isoWeek: string) => {
      const response = await fetch(`/api/workbooks/${isoWeek}/download`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Download failed');
      return response.blob();
    },
    onSuccess: (blob, isoWeek) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipts-${isoWeek}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
    onError: (error) => {
      console.error("Download error:", error);
      toast({
        title: "Download Failed",
        description: "Failed to download workbook. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteReceiptMutation = useMutation({
    mutationFn: async (receiptId: string) => {
      const response = await fetch(`/api/receipts/${receiptId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Delete failed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weeks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/receipts"] });
      toast({
        title: "Receipt Deleted",
        description: "The receipt has been successfully removed.",
      });
    },
    onError: (error) => {
      console.error("Delete error:", error);
      toast({
        title: "Delete Failed",
        description: "Failed to delete receipt. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCameraCapture = (file: File) => {
    setShowCamera(false);
    uploadReceiptMutation.mutate(file);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      uploadReceiptMutation.mutate(file);
    }
  };

  const getReceiptsToShow = () => {
    if (selectedWeek === "all") {
      return allReceipts || [];
    }
    return weekData?.receipts || [];
  };





  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processing':
        return <i className="fas fa-circle-notch animate-spin text-orange-500"></i>;
      case 'processed':
        return <div className="w-2 h-2 bg-receipt-secondary rounded-full"></div>;
      case 'failed':
        return <i className="fas fa-exclamation-triangle text-red-500"></i>;
      default:
        return <div className="w-2 h-2 bg-gray-300 rounded-full"></div>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", sans-serif' }}>
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-xl sticky top-0 z-40 border-b border-gray-200/30">
        <div className="max-w-md mx-auto flex items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">💰 Expenses</h1>
            <p className="text-sm text-gray-500 font-medium">{currentWeek}</p>
          </div>
          <div className="flex items-center space-x-3">
            {/* Offline Indicator */}
            {isOffline && (
              <div className="offline-pulse">
                <i className="fas fa-wifi-slash text-red-500 text-sm"></i>
              </div>
            )}
            
            {/* User Menu */}
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                className="w-9 h-9 rounded-full bg-blue-500 text-white hover:bg-blue-600 p-0 shadow-sm"
                onClick={() => setShowUserMenu(!showUserMenu)}
              >
                <span className="text-sm font-medium">{getUserInitials(user?.displayName)}</span>
              </Button>
              
              {showUserMenu && (
                <div className="absolute top-12 right-0 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl py-2 min-w-52 z-50 border border-gray-200/50">
                  <div className="px-4 py-3 border-b border-gray-100/50">
                    <p className="font-semibold text-gray-900">{user?.displayName}</p>
                    <p className="text-sm text-gray-500">{user?.email}</p>
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full justify-start px-4 py-3 text-red-600 hover:bg-red-50/80 rounded-none font-medium"
                    onClick={() => {
                      setShowUserMenu(false);
                      signOut();
                    }}
                  >
                    <i className="fas fa-arrow-right-from-bracket mr-3"></i>
                    Sign Out
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Click outside to close user menu */}
      {showUserMenu && (
        <div 
          className="fixed inset-0 z-30" 
          onClick={() => setShowUserMenu(false)}
        />
      )}

      <div className="max-w-md mx-auto p-4">
        {/* Weekly Overview */}
        {selectedWeek !== "all" && (
          <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-200/50 p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">This Week</h2>
              {weekData?.workbook && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => downloadWorkbookMutation.mutate(weekData.isoWeek)}
                  disabled={downloadWorkbookMutation.isPending}
                  className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-50 rounded-full"
                >
                  <i className="fas fa-arrow-down-to-line text-sm"></i>
                </Button>
              )}
            </div>
            
            {isLoading ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
                <Skeleton className="h-8" />
              </div>
            ) : (
              <>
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
                
                {weekData?.summary.categoryTotals && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(weekData.summary.categoryTotals).map(([category, total]) => (
                      <span key={category} className={`px-3 py-1.5 rounded-full text-xs font-medium bg-gray-100/80 text-gray-700 backdrop-blur-sm`}>
                        {category}: {formatCurrency(total)}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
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

        {(isLoading || isLoadingAll) ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-20" />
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
                      <i className="fas fa-image text-gray-400 animate-pulse text-lg"></i>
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
                      <span className="px-2 py-0.5 bg-gray-100/80 text-gray-700 text-xs font-medium rounded-full">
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
                <p className="text-sm text-gray-500 mt-1">Tap the + button to add your first receipt</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Action Buttons - iOS 26 Style */}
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
          title="Take single photo"
        >
          <i className="fas fa-camera text-xl"></i>
        </Button>
      </div>

      {/* Hidden file input for gallery selection */}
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
          onSave={(updatedReceipt) => {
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

      {/* Bottom Navigation */}
      <BottomNav />

      {/* Offline Notification - iOS 26 Style */}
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
