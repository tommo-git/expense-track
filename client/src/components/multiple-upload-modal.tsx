import { useState } from "react";
import { X, Upload, FileImage, Archive, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface MultipleUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MultipleUploadModal({ isOpen, onClose }: MultipleUploadModalProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadType, setUploadType] = useState<'images' | 'zip' | 'pdf'>('images');
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const endpoint = uploadType === 'zip' ? '/api/receipts/zip' : '/api/receipts/multiple';
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/weeks'] });
      toast({
        title: "Upload Successful",
        description: data.message,
      });
      onClose();
      setSelectedFiles([]);
    },
    onError: (error: any) => {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload files",
        variant: "destructive",
      });
    }
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      handleFiles(files);
    }
  };

  const handleFiles = (files: File[]) => {
    if (uploadType === 'zip') {
      const zipFiles = files.filter(file => 
        file.type === 'application/zip' || 
        file.type === 'application/x-zip-compressed' ||
        file.name.toLowerCase().endsWith('.zip')
      );
      if (zipFiles.length > 0) {
        setSelectedFiles([zipFiles[0]]); // Only one zip file at a time
      } else {
        toast({
          title: "Invalid File Type",
          description: "Please select a ZIP file",
          variant: "destructive",
        });
      }
    } else if (uploadType === 'pdf') {
      const pdfFiles = files.filter(file => 
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf')
      );
      if (pdfFiles.length > 0) {
        setSelectedFiles(pdfFiles.slice(0, 5)); // Max 5 PDF files
      } else {
        toast({
          title: "Invalid File Type",
          description: "Please select PDF files",
          variant: "destructive",
        });
      }
    } else {
      const imageFiles = files.filter(file => file.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        setSelectedFiles(prev => [...prev, ...imageFiles].slice(0, 20)); // Max 20 images
      } else {
        toast({
          title: "Invalid File Type",
          description: "Please select image files",
          variant: "destructive",
        });
      }
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = () => {
    if (selectedFiles.length === 0) return;

    const formData = new FormData();
    
    if (uploadType === 'zip') {
      formData.append('zipfile', selectedFiles[0]);
    } else if (uploadType === 'pdf') {
      selectedFiles.forEach(file => {
        formData.append('images', file); // Backend expects 'images' for all file types
      });
    } else {
      selectedFiles.forEach(file => {
        formData.append('images', file);
      });
    }

    uploadMutation.mutate(formData);
  };

  const handleTypeChange = (type: 'images' | 'zip' | 'pdf') => {
    setUploadType(type);
    setSelectedFiles([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Upload Multiple Receipts
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X size={20} />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {/* Upload Type Selection */}
          <div className="flex gap-2">
            <Button
              variant={uploadType === 'images' ? 'default' : 'outline'}
              onClick={() => handleTypeChange('images')}
              className="flex-1 text-sm"
            >
              <FileImage size={16} className="mr-1" />
              Images
            </Button>
            <Button
              variant={uploadType === 'pdf' ? 'default' : 'outline'}
              onClick={() => handleTypeChange('pdf')}
              className="flex-1 text-sm"
            >
              <FileText size={16} className="mr-1" />
              PDF Invoices
            </Button>
            <Button
              variant={uploadType === 'zip' ? 'default' : 'outline'}
              onClick={() => handleTypeChange('zip')}
              className="flex-1 text-sm"
            >
              <Archive size={16} className="mr-1" />
              ZIP Archive
            </Button>
          </div>

          {/* Upload Area */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-300 dark:border-gray-600'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <Upload size={48} className="mx-auto mb-4 text-gray-400" />
            <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {uploadType === 'zip' ? 'Drop a ZIP file here' : 
               uploadType === 'pdf' ? 'Drop PDF invoices here' : 
               'Drop multiple images here'}
            </p>
            <p className="text-gray-500 dark:text-gray-400 mb-4">
              {uploadType === 'zip' 
                ? 'or click to select a ZIP file containing receipt images'
                : uploadType === 'pdf'
                ? 'or click to select PDF invoice files (max 5)'
                : 'or click to select multiple receipt images (max 20)'
              }
            </p>
            <input
              type="file"
              multiple={uploadType !== 'zip'}
              accept={uploadType === 'zip' ? '.zip,application/zip' : 
                     uploadType === 'pdf' ? '.pdf,application/pdf' :
                     'image/*'}
              onChange={handleFileInput}
              className="hidden"
              id="file-upload"
            />
            <Button asChild variant="outline">
              <label htmlFor="file-upload" className="cursor-pointer">
                Choose Files
              </label>
            </Button>
          </div>

          {/* Selected Files */}
          {selectedFiles.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-medium text-gray-900 dark:text-white">
                Selected Files ({selectedFiles.length})
              </h3>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      {uploadType === 'zip' ? (
                        <Archive size={20} className="text-gray-500" />
                      ) : (
                        <FileImage size={20} className="text-gray-500" />
                      )}
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {file.name}
                        </p>
                        <p className="text-sm text-gray-500">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(index)}
                    >
                      <X size={16} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload Button */}
          <div className="flex gap-3">
            <Button
              onClick={handleUpload}
              disabled={selectedFiles.length === 0 || uploadMutation.isPending}
              className="flex-1"
            >
              {uploadMutation.isPending ? (
                <>
                  <Loader2 size={20} className="mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Upload size={20} className="mr-2" />
                  Upload {selectedFiles.length} {uploadType === 'zip' ? 'Archive' : 'Images'}
                </>
              )}
            </Button>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>

          {/* Help Text */}
          <div className="text-sm text-gray-500 dark:text-gray-400">
            {uploadType === 'zip' ? (
              <p>
                ZIP files should contain receipt images (JPG, PNG, GIF, WebP). 
                All images will be extracted and processed automatically.
              </p>
            ) : (
              <p>
                Select up to 20 receipt images. Each image will be processed with OCR 
                to extract receipt data automatically.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}