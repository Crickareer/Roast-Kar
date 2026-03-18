import { GoogleGenAI } from "@google/genai";

export async function generateAppIcon() {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: 'A professional, bold mobile app icon for "Roast Kar". The design features a stylized silhouette of a modern car being engulfed in vibrant orange and yellow flames. The background is a sleek matte black. The style is modern, "savage", and high-contrast, similar to premium automotive brand logos but with a fun, aggressive "roast" theme. No text, just the icon.',
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      },
    });

    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error('No image generated in response');
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error('No image data found in response parts');
  } catch (error: any) {
    console.error('Icon Generation Error:', error);
    throw error;
  }
}

export async function generateFeatureGraphic() {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: 'A cinematic, high-energy feature graphic for a mobile app called "Roast Kar". The image shows a wide shot of a customized but slightly "khatara" (beat-up) car parked under a dramatic street lamp at night. Vibrant orange and pink neon flames are licking the edges of the frame. The style is bold, aggressive, and "savage". The composition is wide (landscape) to fit a 1024x500 banner. No text, just the atmospheric, high-octane car scene.',
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9"
        }
      },
    });

    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error('No image generated in response');
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error('No image data found in response parts');
  } catch (error: any) {
    console.error('Feature Graphic Generation Error:', error);
    throw error;
  }
}

export async function generateScreenshot(type: 'home' | 'roast' | 'leaderboard') {
  const prompts = {
    home: 'A high-quality mobile app screenshot for "Roast Kar". The screen shows a bold yellow interface with a large "Upload Your Khatara" button. The style is brutalist, with thick black borders and funky typography. 9:16 aspect ratio.',
    roast: 'A high-quality mobile app screenshot for "Roast Kar". The screen shows a car photo at the top and a savage text roast in a white card at the bottom. The background is vibrant yellow. 9:16 aspect ratio.',
    leaderboard: 'A high-quality mobile app screenshot for "Roast Kar". The screen shows a leaderboard of most roasted car models like "Maruti 800" and "Swift". Bold typography, yellow and black theme. 9:16 aspect ratio.'
  };

  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_API_KEY || process.env.VITE_GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: prompts[type],
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "9:16"
        }
      },
    });

    if (!response.candidates?.[0]?.content?.parts) {
      throw new Error('No image generated in response');
    }

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error('No image data found in response parts');
  } catch (error: any) {
    console.error('Screenshot Generation Error:', error);
    throw error;
  }
}
