import { useState } from "react";

interface Props {
  title: string;
  code: string;
  language?: string;
  editable?: boolean;
  onChange?: (v: string) => void;
}

/** 深色代码编辑器（行号 + 复制 + 可选编辑） */
export function CodeBlock({ title, code, editable, onChange }: Props) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="code-editor">
      <div className="code-head">
        <span>{title}</span>
        <span className="code-actions">
          {editable ? (
            <button className="btn btn-ghost" style={{ color: "#94A3B8", padding: "3px 8px", fontSize: 12 }} onClick={copy}>
              {copied ? "Copied ✓" : "Copy"}
            </button>
          ) : (
            <button className="btn btn-ghost" style={{ color: "#94A3B8", padding: "3px 8px", fontSize: 12 }} onClick={copy}>
              {copied ? "Copied ✓" : "Copy"}
            </button>
          )}
        </span>
      </div>
      <div className="code-body">
        <div className="line-nums">
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        {editable ? (
          <textarea
            className="code-text"
            value={code}
            spellCheck={false}
            onChange={(e) => onChange?.(e.target.value)}
          />
        ) : (
          <pre className="code-text">{code}</pre>
        )}
      </div>
    </div>
  );
}
