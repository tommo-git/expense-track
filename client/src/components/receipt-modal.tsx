import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation } from "@tanstack/react-query";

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

interface ReceiptModalProps {
  receipt: Receipt;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedReceipt: Receipt) => void;
}

export default function ReceiptModal({ receipt, isOpen, onClose, onSave }: ReceiptModalProps) {
  const [formData, setFormData] = useState({
    merchant: receipt.merchant,
    date: receipt.date,
    time: receipt.time,
    gross: receipt.gross.toString(),
    net: receipt.net.toString(),
    vat: receipt.vat.toString(),
    category: receipt.category,
    currency: receipt.currency,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch(`/api/receipts/${receipt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update receipt');
      return response.json();
    },
    onSuccess: (updatedReceipt) => {
      onSave(updatedReceipt);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      merchant: formData.merchant,
      date: formData.date,
      time: formData.time,
      gross: formData.gross,
      net: formData.net,
      vat: formData.vat,
      category: formData.category,
      currency: formData.currency,
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: receipt.currency || 'GBP',
    }).format(amount);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-white/95 backdrop-blur-xl border-gray-200/50 rounded-2xl max-w-md mx-auto max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-gray-900 font-semibold">Edit Receipt</DialogTitle>
        </DialogHeader>

        {/* Receipt Image */}
        <div className="mb-4">
          <img 
            src={receipt.imgUrl} 
            alt="Receipt" 
            className="w-full h-48 object-cover rounded-xl border border-gray-200/50"
          />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="merchant" className="text-gray-700 font-medium">Merchant</Label>
            <Input
              id="merchant"
              value={formData.merchant}
              onChange={(e) => setFormData(prev => ({ ...prev, merchant: e.target.value }))}
              className="bg-white/80 border-gray-200/50 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date" className="text-gray-700 font-medium">Date</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                className="bg-white/80 border-gray-200/50 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="time" className="text-gray-700 font-medium">Time</Label>
              <Input
                id="time"
                type="time"
                value={formData.time}
                onChange={(e) => setFormData(prev => ({ ...prev, time: e.target.value }))}
                className="bg-white/80 border-gray-200/50 rounded-xl"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="category" className="text-gray-700 font-medium">Category</Label>
            <Select value={formData.category} onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}>
              <SelectTrigger className="bg-white/80 border-gray-200/50 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white/95 backdrop-blur-xl border-gray-200/50 rounded-2xl">
                <SelectItem value="meals" className="rounded-xl">Meals</SelectItem>
                <SelectItem value="travel" className="rounded-xl">Travel</SelectItem>
                <SelectItem value="parking" className="rounded-xl">Parking</SelectItem>
                <SelectItem value="accommodation" className="rounded-xl">Accommodation</SelectItem>
                <SelectItem value="other" className="rounded-xl">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="net" className="text-gray-700 font-medium">Net</Label>
              <Input
                id="net"
                type="number"
                step="0.01"
                value={formData.net}
                onChange={(e) => setFormData(prev => ({ ...prev, net: e.target.value }))}
                className="bg-white/80 border-gray-200/50 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="vat" className="text-gray-700 font-medium">VAT</Label>
              <Input
                id="vat"
                type="number"
                step="0.01"
                value={formData.vat}
                onChange={(e) => setFormData(prev => ({ ...prev, vat: e.target.value }))}
                className="bg-white/80 border-gray-200/50 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="gross" className="text-gray-700 font-medium">Total</Label>
              <Input
                id="gross"
                type="number"
                step="0.01"
                value={formData.gross}
                onChange={(e) => setFormData(prev => ({ ...prev, gross: e.target.value }))}
                className="bg-white/80 border-gray-200/50 rounded-xl"
              />
            </div>
          </div>

          <div className="flex space-x-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}