import pdf2pic from "pdf2pic";

export interface PDFProcessResult {
  images: Buffer[];
  textContent?: string;
}

export async function processPDFInvoice(pdfBuffer: Buffer): Promise<PDFProcessResult> {
  try {
    // Convert PDF to images for OCR processing
    const convert = pdf2pic.fromBuffer(pdfBuffer, {
      density: 300,
      saveFilename: "invoice",
      savePath: "/tmp",
      format: "png",
      width: 2000,
      height: 2600
    });

    const images: Buffer[] = [];
    
    // Convert all pages to images
    try {
      const result = await convert.bulk(-1, { responseType: "buffer" });
      
      if (Array.isArray(result)) {
        for (const page of result) {
          if (page && typeof page === 'object' && 'buffer' in page) {
            const pageBuffer = (page as any).buffer;
            if (pageBuffer && Buffer.isBuffer(pageBuffer)) {
              images.push(pageBuffer);
            }
          }
        }
      } else if (result && typeof result === 'object' && 'buffer' in result) {
        const resultBuffer = (result as any).buffer;
        if (resultBuffer && Buffer.isBuffer(resultBuffer)) {
          images.push(resultBuffer);
        }
      }
    } catch (conversionError) {
      console.warn("PDF to image conversion failed:", conversionError);
      throw new Error("PDF conversion failed - please try with an image file instead");
    }

    if (images.length === 0) {
      throw new Error("Failed to convert PDF to images for processing");
    }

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