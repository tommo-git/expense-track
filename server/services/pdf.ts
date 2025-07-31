import pdf2pic from "pdf2pic";

export interface PDFProcessResult {
  images: Buffer[];
  textContent?: string;
}

export async function processPDFInvoice(pdfBuffer: Buffer): Promise<PDFProcessResult> {
  try {
    console.log("Starting PDF processing...");
    
    // Convert PDF to images for OCR processing
    const convert = pdf2pic.fromBuffer(pdfBuffer, {
      density: 300,
      saveFilename: "invoice",
      savePath: "/tmp",
      format: "png",
      width: 2000,
      height: 2600,
      quality: 100
    });

    const images: Buffer[] = [];
    
    // Convert all pages to images
    try {
      console.log("Converting PDF to images...");
      
      // Try to convert just the first page first
      const firstPageResult = await convert(1, { responseType: "buffer" });
      
      if (firstPageResult && typeof firstPageResult === 'object' && 'buffer' in firstPageResult) {
        const pageBuffer = (firstPageResult as any).buffer;
        if (pageBuffer && Buffer.isBuffer(pageBuffer)) {
          images.push(pageBuffer);
          console.log("Successfully converted first page of PDF");
        }
      }
      
      // If first page worked, try to get more pages
      if (images.length > 0) {
        try {
          const bulkResult = await convert.bulk(-1, { responseType: "buffer" });
          
          if (Array.isArray(bulkResult)) {
            // Replace first image and add any additional pages
            images.length = 0; // Clear the single page result
            for (const page of bulkResult) {
              if (page && typeof page === 'object' && 'buffer' in page) {
                const pageBuffer = (page as any).buffer;
                if (pageBuffer && Buffer.isBuffer(pageBuffer)) {
                  images.push(pageBuffer);
                }
              }
            }
          }
        } catch (bulkError) {
          console.warn("Bulk conversion failed, using single page:", bulkError);
          // Keep the single page we already have
        }
      }
      
    } catch (conversionError) {
      console.error("PDF to image conversion failed:", conversionError);
      throw new Error("PDF conversion failed - GraphicsMagick/ImageMagick may not be properly installed");
    }

    if (images.length === 0) {
      throw new Error("Failed to convert PDF to images - no pages processed");
    }

    console.log(`Successfully converted PDF to ${images.length} image(s)`);
    return {
      images
    };
  } catch (error) {
    console.error("PDF processing error:", error);
    throw new Error(`Failed to process PDF invoice: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export function isPDFFile(mimetype: string): boolean {
  return mimetype === 'application/pdf';
}