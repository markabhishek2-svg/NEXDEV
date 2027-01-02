import { useState } from "react";
import { getAIReasoning } from "../services/aiReasoningService";

function AIReasoningTest() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const testAIReasoning = async () => {
    setLoading(true);

    const reasoning = await getAIReasoning();

    console.log(
      "NEXDEV AI REASONING:",
      reasoning
    );

    setResult(reasoning);
    setLoading(false);
  };

  return (
    <div
      style={{
        padding: "24px",
        fontFamily: "monospace",
      }}
    >
      <h2>NEXDEV AI Reasoning Test</h2>

      <button
        onClick={testAIReasoning}
        disabled={loading}
      >
        {loading
          ? "Generating Reasoning..."
          : "Generate AI Reasoning"}
      </button>

      {result && (
        <pre
          style={{
            marginTop: "20px",
            padding: "20px",
            background: "#f7f4f0",
            border: "1px solid #e7deda",
            overflow: "auto",
            maxHeight: "700px",
            whiteSpace: "pre-wrap",
          }}
        >
          {JSON.stringify(
            result,
            null,
            2
          )}
        </pre>
      )}
    </div>
  );
}

export default AIReasoningTest;