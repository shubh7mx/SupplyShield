const models = [
  process.env.OPENROUTER_MODEL,
  "openrouter/free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
].filter(Boolean);

for (const model of [...new Set(models)]) {
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Use the get_dashboard_summary tool now." }],
        tools: [{
          type: "function",
          function: {
            name: "get_dashboard_summary",
            description: "Get dashboard summary",
            parameters: { type: "object", properties: {}, required: [] },
          },
        }],
        tool_choice: "auto",
        max_tokens: 120,
      }),
    });
    const data = await response.json();
    const calls = data.choices?.[0]?.message?.tool_calls ?? [];
    console.log(`${model} => ${response.status} | ${data.model || "no-model"} | tools=${calls.map((call) => call.function?.name).join(",")}`);
    if (!response.ok) console.log(`error=${JSON.stringify(data.error ?? data).slice(0, 240)}`);
  } catch (error) {
    console.log(`${model} => ERROR ${error instanceof Error ? error.message : String(error)}`);
  }
}
