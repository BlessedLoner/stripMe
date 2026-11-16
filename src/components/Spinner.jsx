import React from "react";
import "./Spinner.css";
import Logo from "../assets/Logo.png";

// Brand loader: the logo in a round badge with a spinning plum-to-gold
// ring, a soft glow and a gentle heartbeat. `size` is "small" | "medium" |
// "large" | "xlarge" or a number of pixels; `color` tints the ring and glow.
const SIZES = { small: 40, medium: 64, large: 96, xlarge: 132 };

export const LoveSpinner = ({
  size = "medium",
  color,
  className = "",
  ariaLabel = "Loading",
}) => {
  const px = typeof size === "number" ? size : SIZES[size] || SIZES.medium;

  const style = { "--sp-size": `${px}px` };
  if (color) style["--sp-accent"] = color;

  return (
    <div
      className={`sp-loader ${className}`}
      style={style}
      role="status"
      aria-label={ariaLabel}
      data-testid="love-spinner"
    >
      <span className="sp-loader__glow" aria-hidden="true" />
      <span className="sp-loader__ring" aria-hidden="true" />
      <span className="sp-loader__badge" aria-hidden="true">
        <img src={Logo} alt="" className="sp-loader__logo" draggable="false" />
      </span>
    </div>
  );
};

export default LoveSpinner;
