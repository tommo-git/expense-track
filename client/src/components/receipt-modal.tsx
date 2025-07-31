import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
  status: string;
  imgUrl: string;
}

interface ReceiptModalProps {
  receipt: Receipt;
  isOpen: boolean;
  onClose: () => void;
  onSave: (receipt: Receipt) => void;
}

export default function ReceiptModal({ receipt, isOpen, onClose, onSave }: ReceiptModalProps) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(receipt);

  const updateReceiptMutation = useMutation({
    mutationFn: async (data: Partial<Receipt>) => {
      const response = await apiRequest("PATCH", `/api/receipts/${receipt.id}`, data);
      return response.json();
    },
    onSuccess: (updatedReceipt) => {
      setFormData(updatedReceipt);
      setIsEditing(false);
      onSave(updatedReceipt);
      toast({
        title: "Receipt Updated",
        description: "Your changes have been saved successfully.",
      });
    },
    onError: (error) => {
      console.error("Update error:", error);
      toast({
        title: "Update Failed",
        description: "Failed to update receipt. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteReceiptMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", `/api/receipts/${receipt.id}`);
      return response.json();
    },
    onSuccess: () => {
      onClose();
      toast({
        title: "Receipt Deleted",
        description: "The receipt has been deleted successfully.",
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

  const handleSave = () => {
    updateReceiptMutation.mutate({
      merchant: formData.merchant,
      date: formData.date,
      time: formData.time,
      net: formData.net,
      vat: formData.vat,
      gross: formData.gross,
      currency: formData.currency,
      category: formData.category,
    });
  };

  const handleInputChange = (field: keyof Receipt, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));

    // Auto-calculate gross when net or vat changes
    if (field === 'net' || field === 'vat') {
      const net = parseFloat(field === 'net' ? value : formData.net) || 0;
      const vat = parseFloat(field === 'vat' ? value : formData.vat) || 0;
      const gross = (net + vat).toFixed(2);
      setFormData(prev => ({ ...prev, gross }));
    }
  };

  const handleDownloadImage = () => {
    const link = document.createElement('a');
    link.href = receipt.imgUrl;
    link.download = `receipt-${receipt.merchant}-${receipt.date}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto max-h-screen overflow-y-auto">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>Receipt Details</DialogTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
            className="text-receipt-primary"
          >
            {isEditing ? "Cancel" : "Edit"}
          </Button>
        </DialogHeader>

        <div className="space-y-6">
          {/* Receipt Image */}
          <div className="bg-gray-50 rounded-lg p-4 text-center">
            <img
              src={receipt.imgUrl}
              alt="Receipt"
              className="mx-auto rounded-lg shadow-sm max-h-64 object-contain"
            />
          </div>

          {/* Receipt Data */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="merchant" className="text-sm font-medium text-receipt-text-secondary">
                Merchant
              </Label>
              {isEditing ? (
                <Input
                  id="merchant"
                  value={formData.merchant}
                  onChange={(e) => handleInputChange('merchant', e.target.value)}
                  className="mt-1"
                />
              ) : (
                <p className="mt-1 p-3 bg-gray-50 rounded-lg font-medium">{formData.merchant}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="date" className="text-sm font-medium text-receipt-text-secondary">
                  Date
                </Label>
                {isEditing ? (
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleInputChange('date', e.target.value)}
                    className="mt-1"
                  />
                ) : (
                  <p className="mt-1 p-3 bg-gray-50 rounded-lg">{formatDate(formData.date)}</p>
                )}
              </div>
              <div>
                <Label htmlFor="time" className="text-sm font-medium text-receipt-text-secondary">
                  Time
                </Label>
                {isEditing ? (
                  <Input
                    id="time"
                    type="time"
                    value={formData.time}
                    onChange={(e) => handleInputChange('time', e.target.value)}
                    className="mt-1"
                  />
                ) : (
                  <p className="mt-1 p-3 bg-gray-50 rounded-lg">{formData.time}</p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="category" className="text-sm font-medium text-receipt-text-secondary">
                Category
              </Label>
              {isEditing ? (
                <Select value={formData.category} onValueChange={(value) => handleInputChange('category', value)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="meals">Meals</SelectItem>
                    <SelectItem value="travel">Travel</SelectItem>
                    <SelectItem value="parking">Parking</SelectItem>
                    <SelectItem value="accommodation">Accommodation</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <p className="mt-1 p-3 bg-gray-50 rounded-lg capitalize">{formData.category}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="net" className="text-sm font-medium text-receipt-text-secondary">
                  Net
                </Label>
                {isEditing ? (
                  <Input
                    id="net"
                    type="number"
                    step="0.01"
                    value={formData.net}
                    onChange={(e) => handleInputChange('net', e.target.value)}
                    className="mt-1"
                  />
                ) : (
                  <p className="mt-1 p-3 bg-gray-50 rounded-lg">£{parseFloat(formData.net).toFixed(2)}</p>
                )}
              </div>
              <div>
                <Label htmlFor="vat" className="text-sm font-medium text-receipt-text-secondary">
                  VAT
                </Label>
                {isEditing ? (
                  <Input
                    id="vat"
                    type="number"
                    step="0.01"
                    value={formData.vat}
                    onChange={(e) => handleInputChange('vat', e.target.value)}
                    className="mt-1"
                  />
                ) : (
                  <p className="mt-1 p-3 bg-gray-50 rounded-lg">£{parseFloat(formData.vat).toFixed(2)}</p>
                )}
              </div>
              <div>
                <Label htmlFor="gross" className="text-sm font-medium text-receipt-text-secondary">
                  Total
                </Label>
                {isEditing ? (
                  <Input
                    id="gross"
                    type="number"
                    step="0.01"
                    value={formData.gross}
                    onChange={(e) => handleInputChange('gross', e.target.value)}
                    className="mt-1 font-medium"
                  />
                ) : (
                  <p className="mt-1 p-3 bg-gray-50 rounded-lg font-medium">£{parseFloat(formData.gross).toFixed(2)}</p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="currency" className="text-sm font-medium text-receipt-text-secondary">
                Currency
              </Label>
              {isEditing ? (
                <Select value={formData.currency} onValueChange={(value) => handleInputChange('currency', value)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <p className="mt-1 p-3 bg-gray-50 rounded-lg">{formData.currency}</p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 pt-4 border-t border-gray-200">
            {isEditing ? (
              <Button
                onClick={handleSave}
                disabled={updateReceiptMutation.isPending}
                className="w-full bg-receipt-primary text-white hover:bg-receipt-primary-dark"
              >
                {updateReceiptMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleDownloadImage}
                  variant="outline"
                  className="w-full"
                >
                  Download Image
                </Button>
                <Button
                  onClick={() => deleteReceiptMutation.mutate()}
                  disabled={deleteReceiptMutation.isPending}
                  variant="destructive"
                  className="w-full"
                >
                  {deleteReceiptMutation.isPending ? "Deleting..." : "Delete Receipt"}
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
