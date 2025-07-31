import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import BottomNav from "@/components/bottom-nav";

interface StatsData {
  totalSpent: number;
  totalReceipts: number;
  averageSpent: number;
  categoryBreakdown: { [key: string]: number };
  weeklyData: { week: string; total: number; count: number }[];
}

export default function StatsPage() {
  const [timeRange, setTimeRange] = useState("month");
  
  const { data: statsData, isLoading } = useQuery<StatsData>({
    queryKey: ["/api/stats", timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/stats?range=${timeRange}`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const getCategoryIcon = (category: string) => {
    const icons: { [key: string]: string } = {
      meals: "fas fa-utensils",
      travel: "fas fa-plane",
      parking: "fas fa-parking",
      accommodation: "fas fa-bed",
      other: "fas fa-receipt"
    };
    return icons[category] || "fas fa-receipt";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 pb-20" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
      <div className="max-w-md mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">📊 Statistics</h1>
          <p className="text-gray-600">Your expense insights</p>
        </div>

        {/* Time Range Selector */}
        <div className="mb-6">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-full bg-white/80 backdrop-blur-sm border-gray-200/50 rounded-xl h-12">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white/95 backdrop-blur-xl border-gray-200/50 rounded-2xl">
              <SelectItem value="week" className="rounded-xl">This Week</SelectItem>
              <SelectItem value="month" className="rounded-xl">This Month</SelectItem>
              <SelectItem value="quarter" className="rounded-xl">This Quarter</SelectItem>
              <SelectItem value="year" className="rounded-xl">This Year</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Overview Cards */}
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
              <p className="text-sm text-gray-600 font-medium">Total Spent</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {formatCurrency(statsData?.totalSpent || 0)}
              </p>
            </div>
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
              <p className="text-sm text-gray-600 font-medium">Receipts</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {statsData?.totalReceipts || 0}
              </p>
            </div>
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
              <p className="text-sm text-gray-600 font-medium">Average</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {formatCurrency(statsData?.averageSpent || 0)}
              </p>
            </div>
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
              <p className="text-sm text-gray-600 font-medium">Categories</p>
              <p className="text-2xl font-semibold text-gray-900 tracking-tight">
                {Object.keys(statsData?.categoryBreakdown || {}).length}
              </p>
            </div>
          </div>
        )}

        {/* Category Breakdown */}
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Categories</h2>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(statsData?.categoryBreakdown || {}).map(([category, amount]) => (
                <div key={category} className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl flex items-center justify-center">
                        <i className={`${getCategoryIcon(category)} text-blue-600`}></i>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 capitalize">{category}</p>
                        <p className="text-sm text-gray-600">Expenses</p>
                      </div>
                    </div>
                    <p className="font-semibold text-gray-900 text-lg">
                      {formatCurrency(amount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weekly Trend */}
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Weekly Trend</h2>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {statsData?.weeklyData?.map((week) => (
                <div key={week.week} className="bg-white/70 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/40">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">Week {week.week}</p>
                      <p className="text-sm text-gray-600">{week.count} receipts</p>
                    </div>
                    <p className="font-semibold text-gray-900 text-lg">
                      {formatCurrency(week.total)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}