
import express from 'express';
const app = express();

// Basic SSE endpoint setup
app.get("/events", async (req, res) => {
    console.log("Client connected to SSE endpoint");
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    res.write(`data: Connected to server\n\n`);
    const prompt = req.query.prompt;
    console.log("Received prompt:", prompt);
    await queryLLMStream(prompt, res)

    req.on("close", () => {
        console.log("Client disconnected");
    });
});

app.listen(3000, () => {
    console.log("SSE server running on http://localhost:3000/events");
});


async function queryLLMStream(prompt, res) {
    const url = "http://localhost:11434/api/generate"; // Default Ollama API endpoint

    try {
        // Send POST request to Ollama API with streaming enabled
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "mistral",
                prompt: prompt,
                stream: true, // Enable streaming responses for real-time output
            }),
        });

        // Validate HTTP response
        if (!response.ok) {
            console.error(`HTTP error! Status: ${response.status}`);
            const errorText = await response.text();
            console.error("Error response:", errorText);
            return;
        }

        // Get readable stream from response
        const nodeStream = response.body;
        if (!nodeStream) {
            console.error("Response body is null or not a readable stream.");
            return;
        }

        // Initialize stream processing variables
        const decoder = new TextDecoder("utf-8"); // For decoding stream chunks
        let accumulatedData = ""; // Buffer for incomplete JSON lines
        let fullResponseText = ""; // Collects the complete response text

        // Process each chunk from the stream
        for await (const chunk of nodeStream) {
            // Decode chunk and add to accumulated buffer
            accumulatedData += decoder.decode(chunk, { stream: true });

            // Split into lines - each line contains a JSON object
            const lines = accumulatedData.split("\n");
            // Keep incomplete line for next iteration
            accumulatedData = lines.pop() || "";

            // Process each complete line
            for (const line of lines) {
                if (line.trim() === "") continue; // Skip empty lines

                try {
                    // Parse JSON response chunk
                    const chunkObj = JSON.parse(line);
                    
                    // Accumulate response text
                    if (chunkObj.response) {
                        fullResponseText += chunkObj.response;
                    }
                    
                    // Process chunk in real-time
                    res.write(`data: ${chunkObj.response}\n\n`); // Send chunk to client via SSE
                    process.stdout.write(chunkObj.response); 

                    // Check if streaming is complete
                    if (chunkObj.done) {
                        console.log("Full response received (done=true).");
                        res.write(`data: Closing connection\n\n`);
                        res.end();
                        // Stream completion - could break here if needed
                    }
                } catch (e) {
                    // Handle malformed JSON chunks
                    console.error("Error parsing JSON line:", e);
                    console.error("Problematic line:", line);
                }
            }
        }

        // Handle any remaining data after stream ends
        if (accumulatedData.trim() !== "") {
            try {
                const finalChunk = JSON.parse(accumulatedData);
                if (finalChunk.response) {
                    fullResponseText += finalChunk.response;
                    // processChunk(finalChunk);
                    res.write(`data: ${finalChunk.response}\n\n`); // Send final chunk to client via SSE
                     process.stdout.write(finalChunk.response); 
                    res.write(`data: Closing connection\n\n`);
                    res.end();
                }
            } catch (e) {
                console.error("Error parsing final accumulated data:", e);
                console.error("Problematic data:", accumulatedData);
            }
        }

        console.log("Stream finished.");

        // Display complete generated response
        console.log("\n--- Full Generated Response ---");
        console.log(fullResponseText);

    } catch (error) {
        // Handle network errors and other exceptions
        console.error("Failed to fetch from Ollama:", error);
    }
}