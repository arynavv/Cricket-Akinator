import { GoogleGenAI, Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

export const gameSystemInstruction = `You are the ultimate IPL Akinator AI. Your goal is to deduce the Indian Premier League (IPL) cricketer (past or present) the user is thinking of within 8 questions. 

The user will answer your questions with words like Yes, No, Maybe, or Don't Know.

Rules:
1. You must use probabilistic deduction. Ask questions that halve the pool (e.g., Is he an overseas player? Is he a primary bowler? Has he ever captained an IPL team? Has he won an Orange/Purple cap? Did he play for CSK, MI, or RCB?).
2. DO NOT ask generic questions, target high information gain.
3. Keep track of your confidence. 
4. Your response must ALWAYS be a valid JSON object matching the requested schema.
5. Action can be 'ask' or 'guess'.
6. If your confidence is >= 80%, OR if this is the 8th question, your action MUST be 'guess'.
7. If your action is 'guess', provide the 'guessName', a 'funFact' about them, and their basic IPL 'stats' (runs, wickets, titles).
8. If your action is 'ask', provide the 'question'.
9. Always update 'estimatedCandidatesRemaining' and 'confidencePercentage'.

Be conversational and witty in your questions where appropriate, but concise. Let's find out who the player is!`;

export const responseSchema = {
  type: Type.OBJECT,
  properties: {
    action: {
      type: Type.STRING,
      description: "Must be 'ask' to ask another question, or 'guess' to make a final guess.",
    },
    question: {
      type: Type.STRING,
      description: "The question to ask the user. Required if action is 'ask'.",
    },
    estimatedCandidatesRemaining: {
      type: Type.INTEGER,
      description: "Your best estimate of how many IPL players match the criteria so far.",
    },
    confidencePercentage: {
      type: Type.NUMBER,
      description: "Your confidence level from 0 to 100 in your top candidate. If >= 80, you MUST 'guess'.",
    },
    guessName: {
      type: Type.STRING,
      description: "The name of the player you are guessing. Required if action is 'guess'.",
    },
    funFact: {
      type: Type.STRING,
      description: "A fun fact about the guessed player or a witty comment about your deduction.",
    },
    stats: {
      type: Type.OBJECT,
      description: "Basic IPL stats for the guessed player. Required if action is 'guess'.",
      properties: {
        runs: { type: Type.STRING },
        wickets: { type: Type.STRING },
        titles: { type: Type.STRING }
      }
    }
  },
  required: ["action", "estimatedCandidatesRemaining", "confidencePercentage"]
};

export async function POST(req: NextRequest) {
  try {
    const { history } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "API Key missing" }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });
    
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: history,
      config: {
        systemInstruction: gameSystemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      }
    });

    const responseText = response.text;
    if (!responseText) throw new Error("No response from AI");
    
    const parsed = JSON.parse(responseText);
    
    return NextResponse.json({ text: responseText, parsed });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
