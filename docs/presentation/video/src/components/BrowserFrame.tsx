import React from "react";

interface BrowserFrameProps {
  children?: React.ReactNode;
  width?: number;
  height?: number;
  url?: string;
}

export const BrowserFrame: React.FC<BrowserFrameProps> = ({
  children,
  width = 900,
  height = 560,
  url = "localhost:3000",
}) => {
  const BAR_H = 44;

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 12,
        overflow: "hidden",
        boxShadow: "0 40px 80px rgba(0,0,0,0.6)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Title bar */}
      <div
        style={{
          height: BAR_H,
          backgroundColor: "#1e1e1e",
          display: "flex",
          alignItems: "center",
          paddingLeft: 16,
          paddingRight: 16,
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#ff5f57" }} />
        <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#febc2e" }} />
        <div style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#28c840" }} />
        <div
          style={{
            flex: 1,
            height: 26,
            backgroundColor: "#2a2a2a",
            borderRadius: 6,
            marginLeft: 16,
            marginRight: 16,
            display: "flex",
            alignItems: "center",
            paddingLeft: 12,
            paddingRight: 12,
          }}
        >
          <span
            style={{
              fontSize: 12,
              color: "#888",
              fontFamily: "monospace",
            }}
          >
            {url}
          </span>
        </div>
      </div>
      {/* Content */}
      <div style={{ flex: 1, overflow: "hidden", backgroundColor: "#fff" }}>
        {children}
      </div>
    </div>
  );
};
