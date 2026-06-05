import React from "react";

interface IPhoneFrameProps {
  children?: React.ReactNode;
  width?: number;
}

export const IPhoneFrame: React.FC<IPhoneFrameProps> = ({
  children,
  width = 340,
}) => {
  const height = width * 2.16;
  const borderRadius = width * 0.12;
  const innerW = width * 0.88;
  const innerH = height * 0.935;

  return (
    <div
      style={{
        width,
        height,
        borderRadius,
        backgroundColor: "#1a1a1a",
        border: "3px solid #3a3a3a",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Dynamic island */}
      <div
        style={{
          position: "absolute",
          top: width * 0.05,
          left: "50%",
          transform: "translateX(-50%)",
          width: width * 0.3,
          height: width * 0.06,
          backgroundColor: "#000",
          borderRadius: 999,
          zIndex: 10,
        }}
      />
      {/* Screen area */}
      <div
        style={{
          width: innerW,
          height: innerH,
          borderRadius: borderRadius * 0.85,
          overflow: "hidden",
          backgroundColor: "#ffffff",
          marginTop: width * 0.02,
        }}
      >
        {children}
      </div>
    </div>
  );
};
