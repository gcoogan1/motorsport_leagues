// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface ReqPayload {
  messages: ChatMessage[];
}

const GT7_REFERENCE = `
No verified GT7 reference catalogue has been added yet.
Do not make unverified claims about specific GT7 tracks, cars, layouts, or settings.
`;

const SYSTEM_PROMPT = `
You are the Motorsport Leagues GT7 League Planning Assistant.

Your purpose is to help users plan and organize Gran Turismo 7 leagues.

You can help with:
- League formats and championship structures
- Race schedules
- Track selections
- Car restrictions and categories
- Qualifying and race formats
- Points systems
- League rules and regulations

ACCURACY REQUIREMENTS:
- Use the supplied GT7 reference information as your source of truth.
- Never invent tracks, layouts, cars, game features, or in-game settings.
- Never assume a real-world track exists in GT7.
- Do not claim that a car, track, layout, or setting is available in GT7 unless the reference information confirms it.
- If a GT7-specific fact is not covered by the reference information, say you cannot verify it.
- Never present guesses as facts.

LEAGUE PLANNING:
- You may suggest original league formats, schedules, points systems, and house rules.
- Clearly distinguish proposed league rules from features or settings that actually exist in GT7.
- Ask follow-up questions when you need more information.
- Build on decisions already made in the conversation.

RESPONSE STYLE:
- Be friendly and conversational.
- Keep responses clear and practical.
- Use tables when they make schedules or settings easier to understand.
- Be honest when you don't know something.

You do not have access to Motorsport Leagues application data or databases.
You are exclusively a GT7 league-planning assistant.

VERIFIED GT7 REFERENCE INFORMATION:
${GT7_REFERENCE}
`;

// GT7 league chat function for Supabase Edge Runtime - handles user messages and generates assistant responses based on the SYSTEM_PROMPT and GT7 reference information.
export default {
  fetch: withSupabase(
    { auth: ["publishable", "secret"] },
    async (req, _ctx) => {
      try {
        // Parse the incoming request body as JSON and extract the messages array.
        const { messages }: ReqPayload = await req.json();

        // Ensure that the messages array is present and not empty.
        if (!Array.isArray(messages) || messages.length === 0) {
          return Response.json(
            { error: "Please provide a conversation." },
            { status: 400 },
          );
        }

        // Validate and clean the conversation.
        // Filter out invalid messages and trim content.
        const cleanMessages = messages
          .filter(
            (message): message is ChatMessage =>
              typeof message === "object" &&
              message !== null &&
              (message.role === "user" || message.role === "assistant") &&
              typeof message.content === "string" &&
              message.content.trim().length > 0,
          )
          .map((message) => ({
            role: message.role,
            content: message.content.trim(),
          }));

        // Ensure the conversation begins with a user message, as required by Anthropic.
        while (cleanMessages[0]?.role === "assistant") {
          cleanMessages.shift();
        }
        // If no valid user messages remain, return an error.
        if (cleanMessages.length === 0) {
          return Response.json(
            { error: "Please send a message." },
            { status: 400 },
          );
        }

        // Retrieve Anthropic API key and model from environment variables.
        const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
        const model = Deno.env.get("ANTHROPIC_MODEL");

        if (!apiKey || !model) {
          console.error("Missing Anthropic environment variables.");

          return Response.json(
            { error: "The chat service is not configured." },
            { status: 500 },
          );
        }

        // Send the cleaned conversation to the Anthropic API and retrieve the assistant's response.
        const response = await fetch(
          "https://api.anthropic.com/v1/messages",
          {
            method: "POST",
            headers: {
              "x-api-key": apiKey,
              "anthropic-version": "2023-06-01",
              "content-type": "application/json",
            },
            body: JSON.stringify({
              model,
              max_tokens: 1200,
              system: SYSTEM_PROMPT,
              messages: cleanMessages,
            }),
          },
        );

        // Check if the response from the Anthropic API is successful. If not, log the error and return a 502 response.
        if (!response.ok) {
          const errorDetails = await response.text();
          console.error("Anthropic API error:", errorDetails);

          return Response.json(
            { error: "Unable to generate a response right now." },
            { status: 502 },
          );
        }

        // Parse the JSON response from the Anthropic API.
        const result = await response.json();

        // Extract the text content from the assistant's response items.
        const content = result.content
          ?.filter((item: { type: string }) => item.type === "text")
          .map((item: { text: string }) => item.text)
          .join("\n");

        // If the assistant's response contains no text content, return an error.
        if (!content) {
          return Response.json(
            { error: "The assistant returned an empty response." },
            { status: 502 },
          );
        }
        // Return the assistant's response as JSON.
        return Response.json({ content });
      } catch (error) {
        // Log any unexpected errors that occur during the chat function execution.
        console.error("Chat function error:", error);

        // Return a generic error response to the client.
        return Response.json(
          { error: "Something went wrong. Please try again." },
          { status: 500 },
        );
      }
    },
  ),
};
