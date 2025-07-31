import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import BottomNav from "@/components/bottom-nav";

interface WeekData {
  isoWeek: string;
  receipts: Array<{
    id: string;
    merchant: string;
    date: string;
    time: string;
    gross: number;
    category: string;
    status: string;
    imgUrl: string;
  }>;
  summary: {
    totalGross: number;
    count: number;
  };
}

export default function WeeksPage() {
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeek());
  
  const { data: weekData, isLoading } = useQuery<WeekData>({
    queryKey: ["/api/weeks", selectedWeek],
    queryFn: async () => {
      const response = await fetch(`/api/weeks/${selectedWeek}`);
      if (!response.ok) throw new Error('Failed to fetch week data');
      return response.json();
    },
  });

  const { data: availableWeeks, isLoading: isLoadingWeeks } = useQuery<string[]>({
    queryKey: ["/api/weeks/list"],
    queryFn: async () => {
      const response = await fetch('/api/weeks/list');
      if (!response.ok) throw new Error('Failed to fetch available weeks');
      return response.json();
    },
  });

  function getCurrentWeek() {
    const now = new Date();
    const year = now.getFullYear();
    const start = new Date(year, 0, 1);
    const days = Math.floor((now.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil((days + start.getDay() + 1) / 7);
    return `${year}-W${weekNumber.toString().padStart(2, '0')}`;
  }

  function getWeekDate(isoWeek: string) {
    const [year, week] = isoWeek.split('-W');
    const date = new Date(parseInt(year), 0, 1 + (parseInt(week) - 1) * 7);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function navigateWeek(direction: 'prev' | 'next') {
    const [year, week] = selectedWeek.split('-W');
    const weekNum = parseInt(week);
    
    if (direction === 'prev') {
      if (weekNum > 1) {
        setSelectedWeek(`${year}-W${(weekNum - 1).toString().padStart(2, '0')}`);
      } else {
        setSelectedWeek(`${parseInt(year) - 1}-W52`);
      }
    } else {
      if (weekNum < 52) {
        setSelectedWeek(`${year}-W${(weekNum + 1).toString().padStart(2, '0')}`);
      } else {
        setSelectedWeek(`${parseInt(year) + 1}-W01`);
      }
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const handleDownloadWeek = async () => {
    try {
      const response = await fetch(`/api/workbooks/${selectedWeek}/download`);
      if (response.ok) {
        const { downloadUrl } = await response.json();
        window.open(downloadUrl, '_blank');
      } else {
        alert('No workbook available for this week');
      }
    } catch (error) {
      console.error('Download failed:', error);
      alert('Download failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 pb-20" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
      <div className="max-w-md mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">📅 Weekly View</h1>
          <p className="text-gray-600">Browse receipts by week</p>
        </div>

        {/* Week Navigator */}
        <div className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40 mb-6">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigateWeek('prev')}
              className="rounded-xl"
            >
              <ChevronLeft size={18} />
            </Button>
            
            <div className="text-center">
              <p className="font-semibold text-gray-900">Week {selectedWeek.split('-W')[1]}</p>
              <p className="text-sm text-gray-600">{getWeekDate(selectedWeek)}</p>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigateWeek('next')}
              className="rounded-xl"
            >
              <ChevronRight size={18} />
            </Button>
          </div>
        </div>

        {/* Week Summary */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-gradient-to-br from-blue-50/60 to-indigo-50/60 backdrop-blur-sm rounded-2xl p-4 border border-blue-100/40">
              <p className="text-sm text-gray-600 font-medium">Total Spent</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {formatCurrency(weekData?.summary.totalGross || 0)}
              </p>
            </div>
            <div className="bg-gradient-to-br from-green-50/60 to-emerald-50/60 backdrop-blur-sm rounded-2xl p-4 border border-green-100/40">
              <p className="text-sm text-gray-600 font-medium">Receipts</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {weekData?.summary.count || 0}
              </p>
            </div>
          </div>
        )}

        {/* Download Button */}
        {weekData?.receipts && weekData.receipts.length > 0 && (
          <div className="mb-6">
            <Button
              onClick={handleDownloadWeek}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold py-3 rounded-xl"
            >
              <Download size={18} className="mr-2" />
              Download Excel Report
            </Button>
          </div>
        )}

        {/* Receipts List */}
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Receipts</h2>
          
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-2xl" />
              ))}
            </div>
          ) : weekData?.receipts && weekData.receipts.length > 0 ? (
            <div className="space-y-4">
              {weekData.receipts.map((receipt) => (
                <div
                  key={receipt.id}
                  className="bg-white/70 backdrop-blur-xl rounded-2xl shadow-sm border border-gray-200/40 p-5"
                >
                  <div className="flex items-center space-x-4">
                    <div className="w-14 h-14 bg-gradient-to-br from-gray-50 to-gray-100/80 rounded-2xl flex items-center justify-center overflow-hidden shadow-sm border border-gray-200/30">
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
                    
                    <div className="flex-1">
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
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200/80 rounded-3xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm">
                <i className="fas fa-calendar-times text-gray-400 text-2xl"></i>
              </div>
              <p className="text-gray-600 font-medium text-lg">No receipts this week</p>
              <p className="text-sm text-gray-500 mt-1">Navigate to other weeks or add new receipts</p>
            </div>
          )}
        </div>

        {/* Available Weeks Quick Access */}
        {availableWeeks && availableWeeks.length > 0 && (
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Quick Access</h3>
            <div className="flex flex-wrap gap-2">
              {availableWeeks.slice(0, 6).map((week) => (
                <Button
                  key={week}
                  variant={week === selectedWeek ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedWeek(week)}
                  className="rounded-xl"
                >
                  W{week.split('-W')[1]}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}