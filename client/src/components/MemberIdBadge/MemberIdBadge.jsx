import { useState } from "react";
import { Copy, CopyCheck } from "lucide-react";
import "./MemberIdBadge.css";

const MemberIdBadge = ({
  memberId,
  label = "Member ID",
  showLabel = true,
  copyable = true,
  className = "",
}) => {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  if (!memberId) {
    return null;
  }

  const copyMemberId = async () => {
    try {
      await navigator.clipboard.writeText(memberId);
      setCopied(true);
      setCopyError("");
    } catch {
      setCopied(false);
      setCopyError("Copy unavailable");
    }
  };

  return (
    <div className={`member-id-badge ${className}`.trim()}>
      {showLabel && <span className="member-id-label">{label}</span>}
      <code className="member-id-value">{memberId}</code>
      {copyable && (
        <button
          type="button"
          className="member-id-copy"
          onClick={copyMemberId}
          aria-label={copied ? "Member ID copied" : `Copy ${label}`}
          title={copyError || (copied ? "Copied" : `Copy ${label}`)}
        >
          {copied ? <CopyCheck size={14} /> : <Copy size={14} />}
        </button>
      )}
      {copyable && (
        <span className="member-id-feedback" role="status">
          {copyError || (copied ? "Copied" : "")}
        </span>
      )}
    </div>
  );
};

export default MemberIdBadge;
