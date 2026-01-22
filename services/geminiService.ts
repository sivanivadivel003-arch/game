
import { GoogleGenAI, Type } from "@google/genai";
import { GeminiReview } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function getGourmetReview(score: number, length: number): Promise<GeminiReview> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `The player just finished a game of Neon Serpent. 
      Final Score: ${score}. 
      Final Snake Length: ${length}. 
      Act as a high-end, slightly pretentious food critic or a sarcastic video game judge. 
      Provide a "Gourmet Review" of their performance.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "A creative title for the review." },
            critique: { type: Type.STRING, description: "The detailed critique of the performance." },
            rank: { type: Type.STRING, description: "A funny rank (e.g., 'Garden Worm', 'Ouroboros King')." },
            recommendation: { type: Type.STRING, description: "A witty tip for the next run." }
          },
          required: ["title", "critique", "rank", "recommendation"]
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Gemini returned an empty response");
    }

    return JSON.parse(text.trim()) as GeminiReview;
  } catch (error) {
    console.error("Gemini Review Error:", error);
    return {
      title: "An Empty Plate",
      critique: "The culinary performance was so avant-garde that our AI critics were left speechless.",
      rank: "Invisible Serpent",
      recommendation: "Try eating the red squares next time."
    };
  }
}
