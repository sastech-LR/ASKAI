import { Hono } from "hono";

const aiRouter = new Hono();

// ─── POST /api/chat ───────────────────────────────────────────────────────────

aiRouter.post("/chat", async (c) => {
  try {
    const body = (await c.req.json()) as {
      model: string;
      messages: { role: string; content: string }[];
      systemPrompt?: string;
    };

    const { model, messages, systemPrompt } = body;

    if (!model || !messages || !Array.isArray(messages)) {
      return c.json({ error: { message: "model and messages are required", code: "INVALID_INPUT" } }, 400);
    }

    let content = "";
    let resolvedModel = model;

    if (model === "claude") {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) return c.json({ error: { message: "ANTHROPIC_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const claudeBody: Record<string, unknown> = {
        model: "claude-sonnet-4-6",
        max_tokens: 8096,
        messages: messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
      };
      if (systemPrompt) claudeBody.system = systemPrompt;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(claudeBody),
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `Claude API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as { content: { type: string; text: string }[] };
      content = data.content?.find((b) => b.type === "text")?.text ?? "";
      resolvedModel = "claude-sonnet-4-6";

    } else if (["gpt-5", "gpt-5.1", "gpt-5.2", "gpt-5-mini", "gpt-5-nano"].includes(model)) {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const oaiMessages: { role: string; content: string }[] = [];
      if (systemPrompt) oaiMessages.push({ role: "system", content: systemPrompt });
      oaiMessages.push(...messages);

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages: oaiMessages, temperature: 1 }),
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `OpenAI API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as { choices: { message: { content: string } }[] };
      content = data.choices?.[0]?.message?.content ?? "";
      resolvedModel = model;

    } else if (model === "gemini") {
      const apiKey = process.env.GOOGLE_API_KEY;
      if (!apiKey) return c.json({ error: { message: "GOOGLE_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const geminiContents = messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

      const geminiBody: Record<string, unknown> = { contents: geminiContents };
      if (systemPrompt) {
        geminiBody.systemInstruction = { parts: [{ text: systemPrompt }] };
      }

      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(geminiBody),
        }
      );

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `Gemini API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as {
        candidates: { content: { parts: { text: string }[] } }[];
      };
      content = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      resolvedModel = "gemini-3-pro-preview";

    } else if (model === "grok" || model === "grok-reasoning") {
      const apiKey = process.env.GROK_API_KEY;
      if (!apiKey) return c.json({ error: { message: "GROK_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const grokModel =
        model === "grok-reasoning" ? "grok-4-fast-reasoning" : "grok-4-fast-non-reasoning";

      const grokMessages: { role: string; content: string }[] = [];
      if (systemPrompt) grokMessages.push({ role: "system", content: systemPrompt });
      grokMessages.push(...messages);

      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: grokModel, messages: grokMessages }),
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `Grok API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as { choices: { message: { content: string } }[] };
      content = data.choices?.[0]?.message?.content ?? "";
      resolvedModel = grokModel;

    } else {
      return c.json({ error: { message: `Unknown model: ${model}`, code: "INVALID_MODEL" } }, 400);
    }

    return c.json({ data: { content, model: resolvedModel } });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/chat/stream ────────────────────────────────────────────────────

aiRouter.post("/chat/stream", async (c) => {
  try {
    const body = (await c.req.json()) as { input: string | unknown[] };
    const { input } = body;

    if (!input) {
      return c.json({ error: { message: "input is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: "gpt-5.1", input, stream: true }),
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `OpenAI streaming error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    return new Response(res.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("POST /api/chat/stream error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/image/generate ─────────────────────────────────────────────────

aiRouter.post("/image/generate", async (c) => {
  try {
    const body = (await c.req.json()) as {
      provider: "gpt-1" | "gpt-1.5" | "ideogram" | "nano-banana";
      prompt: string;
      size?: string;
      aspectRatio?: string;
    };

    const { provider, prompt, size, aspectRatio } = body;

    if (!provider || !prompt) {
      return c.json({ error: { message: "provider and prompt are required", code: "INVALID_INPUT" } }, 400);
    }

    if (provider === "gpt-1" || provider === "gpt-1.5") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const modelName = provider === "gpt-1" ? "gpt-image-1" : "gpt-image-1.5";
      const reqBody: Record<string, unknown> = { model: modelName, prompt, response_format: "b64_json" };
      if (size) reqBody.size = size;

      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(reqBody),
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `OpenAI image error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as { data: { b64_json: string }[] };
      const base64 = data.data?.[0]?.b64_json ?? "";
      return c.json({ data: { base64, provider } });

    } else if (provider === "ideogram") {
      const ideogramKey = process.env.IDEOGRAM_API_KEY ?? "";
      if (!ideogramKey) return c.json({ error: { message: "IDEOGRAM_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const formData = new FormData();
      formData.append("prompt", prompt);
      if (aspectRatio) formData.append("aspect_ratio", aspectRatio);

      const res = await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
        method: "POST",
        headers: {
          "Api-Key": ideogramKey,
        },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `Ideogram API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const result = (await res.json()) as { data: { url: string }[] };
      const url = result.data?.[0]?.url ?? "";
      return c.json({ data: { url, provider } });

    } else if (provider === "nano-banana") {
      const apiKey = process.env.GOOGLE_API_KEY;
      if (!apiKey) return c.json({ error: { message: "GOOGLE_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

      const geminiBody = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
      };

      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(geminiBody),
        }
      );

      if (!res.ok) {
        const err = await res.text();
        return c.json({ error: { message: `Gemini image error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
      }

      const data = (await res.json()) as {
        candidates: {
          content: {
            parts: { inlineData?: { mimeType: string; data: string }; text?: string }[];
          };
        }[];
      };

      const imagePart = data.candidates?.[0]?.content?.parts?.find(
        (p: { inlineData?: { mimeType: string; data: string }; text?: string }) => p.inlineData
      );
      const base64 = imagePart?.inlineData?.data ?? "";
      return c.json({ data: { base64, provider } });

    } else {
      return c.json({ error: { message: `Unknown provider: ${provider}`, code: "INVALID_PROVIDER" } }, 400);
    }
  } catch (err) {
    console.error("POST /api/image/generate error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/voice/tts ──────────────────────────────────────────────────────

aiRouter.post("/voice/tts", async (c) => {
  try {
    const body = (await c.req.json()) as {
      text: string;
      voiceId?: string;
      modelId?: string;
    };

    const { text, voiceId = "21m00Tcm4TlvDq8ikWAM", modelId = "eleven_flash_v2_5" } = body;

    if (!text) {
      return c.json({ error: { message: "text is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ELEVENLABS_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({ text, model_id: modelId }),
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `ElevenLabs TTS error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const audioBuffer = await res.arrayBuffer();
    return new Response(audioBuffer, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    console.error("POST /api/voice/tts error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/voice/sts ──────────────────────────────────────────────────────

aiRouter.post("/voice/sts", async (c) => {
  try {
    const formData = await c.req.formData();
    const audioFile = formData.get("audio") as File | null;
    const voiceId = (formData.get("voiceId") as string | null) ?? "JBFqnCBsd6RMkjVDRZzb";

    if (!audioFile) {
      return c.json({ error: { message: "audio file is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ELEVENLABS_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const outForm = new FormData();
    outForm.append("audio", audioFile);

    const res = await fetch(`https://api.elevenlabs.io/v1/speech-to-speech/${voiceId}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey },
      body: outForm,
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `ElevenLabs STS error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const audioBuffer = await res.arrayBuffer();
    return new Response(audioBuffer, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    console.error("POST /api/voice/sts error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/voice/music ────────────────────────────────────────────────────

aiRouter.post("/voice/music", async (c) => {
  try {
    const body = (await c.req.json()) as {
      prompt: string;
      duration_ms?: number;
      force_instrumental?: boolean;
    };

    const { prompt, duration_ms, force_instrumental } = body;

    if (!prompt) {
      return c.json({ error: { message: "prompt is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ELEVENLABS_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const reqBody: Record<string, unknown> = { prompt, model_id: "music_v1" };
    if (duration_ms !== undefined) reqBody.duration_ms = duration_ms;
    if (force_instrumental !== undefined) reqBody.force_instrumental = force_instrumental;

    const res = await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify(reqBody),
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `ElevenLabs Music error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const audioBuffer = await res.arrayBuffer();
    return new Response(audioBuffer, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    console.error("POST /api/voice/music error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/voice/sfx ──────────────────────────────────────────────────────

aiRouter.post("/voice/sfx", async (c) => {
  try {
    const body = (await c.req.json()) as {
      text: string;
      duration_seconds?: number;
      loop?: boolean;
    };

    const { text, duration_seconds, loop } = body;

    if (!text) {
      return c.json({ error: { message: "text is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ELEVENLABS_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const reqBody: Record<string, unknown> = { text };
    if (duration_seconds !== undefined) reqBody.duration_seconds = duration_seconds;
    if (loop !== undefined) reqBody.loop = loop;

    const res = await fetch(
      "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": apiKey,
        },
        body: JSON.stringify(reqBody),
      }
    );

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `ElevenLabs SFX error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const audioBuffer = await res.arrayBuffer();
    return new Response(audioBuffer, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    console.error("POST /api/voice/sfx error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/transcribe ─────────────────────────────────────────────────────

aiRouter.post("/transcribe", async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return c.json({ error: { message: "file is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const outForm = new FormData();
    outForm.append("file", file);
    outForm.append("model", "gpt-4o-mini-transcribe");

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: outForm,
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `OpenAI transcription error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = (await res.json()) as { text: string };
    return c.json({ data: { text: data.text } });
  } catch (err) {
    console.error("POST /api/transcribe error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── POST /api/video/create ───────────────────────────────────────────────────

aiRouter.post("/video/create", async (c) => {
  try {
    const body = (await c.req.json()) as {
      model: "sora-2" | "sora-2-pro";
      prompt: string;
      size?: string;
      seconds?: number;
    };

    const { model, prompt, size, seconds } = body;

    if (!model || !prompt) {
      return c.json({ error: { message: "model and prompt are required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const outForm = new FormData();
    outForm.append("model", model);
    outForm.append("prompt", prompt);
    if (size) outForm.append("size", size);
    if (seconds !== undefined) outForm.append("duration", String(seconds));

    const res = await fetch("https://api.openai.com/v1/videos", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: outForm,
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `OpenAI video error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = (await res.json()) as { id: string; status: string };
    return c.json({ data: { id: data.id, status: data.status } });
  } catch (err) {
    console.error("POST /api/video/create error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/video/status/:id ────────────────────────────────────────────────

aiRouter.get("/video/status/:id", async (c) => {
  try {
    const id = c.req.param("id");

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const res = await fetch(`https://api.openai.com/v1/videos/${id}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `OpenAI video status error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = (await res.json()) as { id: string; status: string; progress?: number };
    return c.json({ data: { id: data.id, status: data.status, progress: data.progress } });
  } catch (err) {
    console.error("GET /api/video/status error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/video/download/:id ─────────────────────────────────────────────

aiRouter.get("/video/download/:id", async (c) => {
  try {
    const id = c.req.param("id");

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENAI_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const res = await fetch(`https://api.openai.com/v1/videos/${id}/content`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `OpenAI video download error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const videoBuffer = await res.arrayBuffer();
    return new Response(videoBuffer, {
      headers: { "Content-Type": "video/mp4" },
    });
  } catch (err) {
    console.error("GET /api/video/download error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/weather ─────────────────────────────────────────────────────────

aiRouter.get("/weather", async (c) => {
  try {
    const q = c.req.query("q");
    const lat = c.req.query("lat");
    const lon = c.req.query("lon");
    const units = c.req.query("units") ?? "metric";

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENWEATHER_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({ appid: apiKey, units });
    if (q) params.set("q", q);
    if (lat) params.set("lat", lat);
    if (lon) params.set("lon", lon);

    const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?${params}`);

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `Weather API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/weather error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/weather/forecast ────────────────────────────────────────────────

aiRouter.get("/weather/forecast", async (c) => {
  try {
    const q = c.req.query("q");
    const lat = c.req.query("lat");
    const lon = c.req.query("lon");
    const units = c.req.query("units") ?? "metric";

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) return c.json({ error: { message: "OPENWEATHER_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({ appid: apiKey, units });
    if (q) params.set("q", q);
    if (lat) params.set("lat", lat);
    if (lon) params.set("lon", lon);

    const res = await fetch(`https://api.openweathermap.org/data/2.5/forecast?${params}`);

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `Forecast API error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/weather/forecast error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/stocks/quote ────────────────────────────────────────────────────

aiRouter.get("/stocks/quote", async (c) => {
  try {
    const symbol = c.req.query("symbol");

    if (!symbol) {
      return c.json({ error: { message: "symbol is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ALPHA_VANTAGE_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({
      function: "GLOBAL_QUOTE",
      symbol,
      apikey: apiKey,
    });

    const res = await fetch(`https://www.alphavantage.co/query?${params}`);

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `Alpha Vantage error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/stocks/quote error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/stocks/search ───────────────────────────────────────────────────

aiRouter.get("/stocks/search", async (c) => {
  try {
    const keywords = c.req.query("keywords");

    if (!keywords) {
      return c.json({ error: { message: "keywords is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ALPHA_VANTAGE_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({
      function: "SYMBOL_SEARCH",
      keywords,
      apikey: apiKey,
    });

    const res = await fetch(`https://www.alphavantage.co/query?${params}`);

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `Alpha Vantage error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/stocks/search error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/crypto/rate ─────────────────────────────────────────────────────

aiRouter.get("/crypto/rate", async (c) => {
  try {
    const from_currency = c.req.query("from_currency");
    const to_currency = c.req.query("to_currency");

    if (!from_currency || !to_currency) {
      return c.json({ error: { message: "from_currency and to_currency are required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return c.json({ error: { message: "ALPHA_VANTAGE_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({
      function: "CURRENCY_EXCHANGE_RATE",
      from_currency,
      to_currency,
      apikey: apiKey,
    });

    const res = await fetch(`https://www.alphavantage.co/query?${params}`);

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `Alpha Vantage error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/crypto/rate error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/movies/search ───────────────────────────────────────────────────

aiRouter.get("/movies/search", async (c) => {
  try {
    const query = c.req.query("query");
    const page = c.req.query("page") ?? "1";

    if (!query) {
      return c.json({ error: { message: "query is required", code: "INVALID_INPUT" } }, 400);
    }

    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) return c.json({ error: { message: "TMDB_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const params = new URLSearchParams({ query, page });

    const res = await fetch(`https://api.themoviedb.org/3/search/movie?${params}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `TMDB error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/movies/search error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

// ─── GET /api/movies/trending ─────────────────────────────────────────────────

aiRouter.get("/movies/trending", async (c) => {
  try {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) return c.json({ error: { message: "TMDB_API_KEY not configured", code: "CONFIG_ERROR" } }, 500);

    const res = await fetch("https://api.themoviedb.org/3/trending/movie/week", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      const err = await res.text();
      return c.json({ error: { message: `TMDB error: ${err}`, code: "UPSTREAM_ERROR" } }, 502);
    }

    const data = await res.json();
    return c.json({ data });
  } catch (err) {
    console.error("GET /api/movies/trending error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

export { aiRouter };
