import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_KEY 
});

export interface ReceiptData {
  merchant: string;
  date: string; // ISO date string
  time: string; // HH:MM format
  net: number;
  vat: number;
  gross: number;
  currency: string;
  category: "meals" | "travel" | "parking" | "accommodation" | "other";
  confidence: number; // 0-1 scale
}

export async function extractReceiptData(base64Image: string): Promise<ReceiptData> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an expert OCR system for receipt processing. Analyze the receipt image and extract the following information in JSON format:
{
  "merchant": "Business name",
  "date": "YYYY-MM-DD",
  "time": "HH:MM",
  "net": 0.00,
  "vat": 0.00,
  "gross": 0.00,
  "currency": "GBP",
  "category": "meals|travel|parking|accommodation|other",
  "confidence": 0.8
}

Rules:
- If VAT is not shown separately, calculate it assuming 20% rate for UK or estimate based on context
- Category should be: meals (restaurants, cafes, food), travel (transport, fuel), parking, accommodation (hotels), or other
- Currency should be 3-letter code (GBP, EUR, USD, etc.)
- Time should be 24-hour format
- Confidence should reflect how clear the text is (0.1-1.0)
- If confidence < 0.8, still provide best estimates but mark accordingly
- gross = net + vat (ensure this is consistent)`
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extract the receipt data from this image:"
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 500,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Validate and clean the result
    const receiptData: ReceiptData = {
      merchant: result.merchant || "Unknown Merchant",
      date: result.date || new Date().toISOString().split('T')[0],
      time: result.time || "12:00",
      net: parseFloat(result.net) || 0,
      vat: parseFloat(result.vat) || 0,
      gross: parseFloat(result.gross) || 0,
      currency: result.currency || "GBP",
      category: ["meals", "travel", "parking", "accommodation", "other"].includes(result.category) 
        ? result.category 
        : "other",
      confidence: Math.max(0, Math.min(1, parseFloat(result.confidence) || 0.5))
    };

    // Ensure gross = net + vat
    if (Math.abs(receiptData.gross - (receiptData.net + receiptData.vat)) > 0.01) {
      receiptData.gross = receiptData.net + receiptData.vat;
    }

    return receiptData;

  } catch (error) {
    console.error("OpenAI Vision API error:", error);
    throw new Error("Failed to process receipt image: " + (error as Error).message);
  }
}
