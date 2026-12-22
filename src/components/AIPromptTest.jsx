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
        background: "#eeeeeb",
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
            color: "#26352f",
          }}
        >
          NEXDEV AI Prompt Test
        </h1>

        <p
          style={{
            marginBottom: "24px",
            color: "#657461",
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
            border: "1px solid #26352f",
            background: loading
              ? "#d9d9d4"
              : "#26352f",
            color: loading ? "#657461" : "#ffffff",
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
              background: "#fafaf8",
              border: "1px solid #d4d4cf",
              overflow: "auto",
              maxHeight: "700px",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              fontSize: "13px",
              lineHeight: 1.6,
              color: "#26352f",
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