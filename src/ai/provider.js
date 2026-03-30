const https = require("https");

// AI Provider Abstraction

class AIProvider {
  constructor(provider, apiKey, model = null) {
    this.provider = provider;
    this.apiKey = apiKey;
    this.model = model || this.getDefaultModel();
  }

  getDefaultModel() {
    const defaults = {
      claude: "claude-sonnet-4-20250514",
      openai: "gpt-4o",
      gemini: "gemini-2.0-flash",
      groq: "llama-3.3-70b-versatile",
    };
    return defaults[this.provider] || "claude-sonnet-4-20250514";
  }

  async generate(systemPrompt, userPrompt, maxTokens = 4096) {
    // Rate limiting: wait between calls to avoid quota errors
    if (this._lastCall) {
      const elapsed = Date.now() - this._lastCall;
      const delays = { gemini: 5000, groq: 3000, openai: 1000, claude: 500 };
      const delay = delays[this.provider] || 2000;
      if (elapsed < delay) {
        await new Promise((r) => setTimeout(r, delay - elapsed));
      }
    }
    this._lastCall = Date.now();

    // Retry logic: up to 3 attempts with exponential backoff
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await this._callProvider(systemPrompt, userPrompt, maxTokens);
      } catch (err) {
        lastError = err;
        const isRateLimit =
          err.message.includes("quota") ||
          err.message.includes("rate") ||
          err.message.includes("429") ||
          err.message.includes("Too Many");
        if (isRateLimit && attempt < 3) {
          const wait = attempt * 10000; // 10s, 20s backoff
          console.log(
            `\n    ⏳ Rate limited. Waiting ${wait / 1000}s before retry (attempt ${attempt + 1}/3)...`,
          );
          await new Promise((r) => setTimeout(r, wait));
        } else {
          throw err;
        }
      }
    }
    throw lastError;
  }

  async _callProvider(systemPrompt, userPrompt, maxTokens) {
    switch (this.provider) {
      case "claude":
        return this.callClaude(systemPrompt, userPrompt, maxTokens);
      case "openai":
        return this.callOpenAI(systemPrompt, userPrompt, maxTokens);
      case "gemini":
        return this.callGemini(systemPrompt, userPrompt, maxTokens);
      case "groq":
        return this.callGroq(systemPrompt, userPrompt, maxTokens);
      default:
        throw new Error(`Unknown AI provider: ${this.provider}`);
    }
  }

  //Claude (Anthropic)

  async callClaude(systemPrompt, userPrompt, maxTokens) {
    const body = JSON.stringify({
      model: this.model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const data = await this.httpRequest({
      hostname: "api.anthropic.com",
      path: "/v1/messages",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body,
    });

    if (data.error) {
      throw new Error(`Claude API error: ${data.error.message}`);
    }

    return data.content?.[0]?.text || "";
  }

  //OpenAI

  async callOpenAI(systemPrompt, userPrompt, maxTokens) {
    const body = JSON.stringify({
      model: this.model,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const data = await this.httpRequest({
      hostname: "api.openai.com",
      path: "/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body,
    });

    if (data.error) {
      throw new Error(`OpenAI API error: ${data.error.message}`);
    }

    return data.choices?.[0]?.message?.content || "";
  }

  // Gemini

  async callGemini(systemPrompt, userPrompt, maxTokens) {
    const body = JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ parts: [{ text: userPrompt }] }],
      generationConfig: { maxOutputTokens: maxTokens },
    });

    const data = await this.httpRequest({
      hostname: "generativelanguage.googleapis.com",
      path: `/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    if (data.error) {
      throw new Error(`Gemini API error: ${data.error.message}`);
    }

    return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  // Groq

  async callGroq(systemPrompt, userPrompt, maxTokens) {
    const body = JSON.stringify({
      model: this.model,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const data = await this.httpRequest({
      hostname: "api.groq.com",
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body,
    });

    if (data.error) {
      throw new Error(`Groq API error: ${data.error.message}`);
    }

    return data.choices?.[0]?.message?.content || "";
  }

  // HTTP Helper

  httpRequest({ hostname, path, method, headers, body }) {
    return new Promise((resolve, reject) => {
      const req = https.request({ hostname, path, method, headers }, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(
              new Error(`Failed to parse API response: ${data.slice(0, 200)}`),
            );
          }
        });
      });

      req.on("error", reject);
      req.setTimeout(120000, () => {
        req.destroy();
        reject(new Error("API request timed out (120s)"));
      });

      if (body) req.write(body);
      req.end();
    });
  }
}

module.exports = { AIProvider };
