import { useState } from "react";
import { getAIContext } from "../services/aiContextService";

function AIContextTest() {
  const [context, setContext] = useState(null);
  const [loading, setLoading] = useState(false);

  const testAIContext = async () => {
    setLoading(true);

    const result = await getAIContext();

    console.log(
      "NEXDEV AI CONTEXT:",
      result
    );

    setContext(result);

    setLoading(false);
  };

  return (
    <div
      style={{
        padding: "24px",
        fontFamily: "monospace",
      }}
    >
      <h2>
        NEXDEV AI Context Test
      </h2>

      <button
        onClick={testAIContext}
        disabled={loading}
      >
        {loading
          ? "Generating Context..."
          : "Generate AI Context"}
      </button>

      {context && (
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
            context,
            null,
            2
          )}
        </pre>
      )}
    </div>
  );
}

export default AIContextTest;