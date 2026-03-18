import { GoogleGenAI, HarmCategory, HarmBlockThreshold, ThinkingLevel } from "@google/genai";

export async function getRoast(imageBase64: string) {
  try {
    // Try to get key from various sources
    const gProcess = (globalThis as any).process;
    const winProcess = (window as any).process;
    const buildTimeKey = (typeof __BUILD_TIME_GEMINI_API_KEY__ !== 'undefined' ? __BUILD_TIME_GEMINI_API_KEY__ : null);

    console.log("--- Client API Key Check ---");
    console.log("globalThis.process.env.GEMINI_API_KEY:", !!gProcess?.env?.GEMINI_API_KEY);
    console.log("window.process.env.GEMINI_API_KEY:", !!winProcess?.env?.GEMINI_API_KEY);
    console.log("buildTimeKey:", !!buildTimeKey && buildTimeKey !== "MY_GEMINI_API_KEY");
    
    const apiKey = gProcess?.env?.API_KEY || 
                   gProcess?.env?.GEMINI_API_KEY || 
                   winProcess?.env?.API_KEY || 
                   winProcess?.env?.GEMINI_API_KEY || 
                   (import.meta as any).env?.VITE_API_KEY ||
                   (import.meta as any).env?.VITE_GEMINI_API_KEY ||
                   (buildTimeKey !== "MY_GEMINI_API_KEY" ? buildTimeKey : null);
    
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "") {
      console.log("No client-side key, falling back to server-side roast...");
      const response = await fetch("/api/roast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Server roast failed");
      return data.text;
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = "gemini-3-flash-preview";
    
    const mimeTypeMatch = imageBase64.match(/^data:(image\/[a-zA-Z+]+);base64,/);
    const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : "image/jpeg";
    const base64Data = imageBase64.split(",")[1];

    const prompt = `
      You are a savage Indian stand-up comedian who specializes in roasting cars. 
      Look at this image of a car and roast it mercilessly in an "Indian way".
      
      Guidelines:
      - Use a mix of English and Hindi (Hinglish).
      - KEEP IT CRISP: Max 3-4 punchy lines. No long paragraphs.
      - Use common Indian car tropes: 
          - "EMI pe li hai kya?" (Did you buy it on EMI?)
          - "Mileage kitna deti hai?" (What's the mileage?)
          - "Papa ki pari/pari ka auto"
          - "Jugad" repairs
          - "Uber/Ola potential"
      - Be brutal but funny. 
      - Format the output as a few short, punchy bullet points or one-liners.
      - Start with a very short, catchy Indian greeting.
      - CRITICAL: You MUST end the response with the car model name in this EXACT format: [MODEL: Name] (e.g., [MODEL: Thar] or [MODEL: Maruti 800]). Use simple names like Thar, Swift, Fortuner, Creta, or Maruti 800 if possible.
    `;

    const imagePart = {
      inlineData: {
        mimeType,
        data: base64Data,
      },
    };

    const result = await ai.models.generateContent({
      model,
      contents: { parts: [imagePart, { text: prompt }] },
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        safetySettings: [
          { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
          { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
      },
    });

    return result.text;
  } catch (error: any) {
    console.error("Roast error details:", error);
    
    // If it's a server error, we might have a specific message
    const errorMsg = error?.message || "";
    
    if (errorMsg.includes("API key") || errorMsg.includes("Secrets")) {
      return "Bhai, API Key ka locha hai. Secrets mein 'GEMINI_API_KEY' check karo!";
    }
    
    if (errorMsg.includes("safety") || errorMsg.includes("Safety")) {
      return "Bhai, teri gaadi itni khatarnak hai ki AI dar gaya! (Safety filter hit)";
    }

    if (errorMsg.includes("quota") || errorMsg.includes("Quota")) {
      return "Bhai, AI thak gaya hai (Quota exceeded). Thodi der baad try kar!";
    }

    return `Bhai, teri gaadi dekh ke AI behosh ho gaya! (Error: ${errorMsg.substring(0, 50)})`;
  }
}
