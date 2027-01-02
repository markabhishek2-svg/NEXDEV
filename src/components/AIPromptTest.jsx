import { useState } from "react";
import { buildAIRequest } from "../services/aiPromptService";

function AIPromptTest() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const testPrompt = async () => {
    try {
      setLoading(true);

      const response = await buildAIRequest();

      console.log("NEXDEV AI REQUEST:", response);

      setResult(response);
    } catch (error) {
      console.error("AI Prompt Test Error:", error);

      setResult({
        success: false,
        error: {
          message:
            error?.message || "Failed to build AI request.",
          name:
            error?.name || "Error",
        },
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: "32px",
        minHeight: "100%",
        background: "#f0ebe7",
        fontFamily:
          "Inter, ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
        }}
      >
        <h1
          style={{
            marginBottom: "8px",
            color: "#762f43",
          }}
        >
          NEXDEV AI Prompt Test
        </h1>

        <p
          style={{
            marginBottom: "24px",
            color: "#a65366",
          }}
        >
          Generates the grounded AI request from the
          NEXDEV workspace context.
        </p>

        <button
          type="button"
          onClick={testPrompt}
          disabled={loading}
          style={{
            padding: "12px 18px",
            border: "1px solid #762f43",
            background: loading
              ? "#e7deda"
              : "#762f43",
            color: loading ? "#a65366" : "#fffefc",
            cursor: loading
              ? "not-allowed"
              : "pointer",
            fontSize: "14px",
            fontWeight: 600,
          }}
        >
          {loading
            ? "Preparing AI Request..."
            : "Generate AI Request"}
        </button>

        {result && (
          <pre
            style={{
              marginTop: "24px",
              padding: "24px",
              background: "#f7f4f0",
              border: "1px solid #e7deda",
              overflow: "auto",
              maxHeight: "700px",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              fontSize: "13px",
              lineHeight: 1.6,
              color: "#762f43",
            }}
          >
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}

export default AIPromptTest;