"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
}

export const ShareModal = ({ isOpen, onClose, url }: ShareModalProps) => {
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback for older browsers
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Share" width="max-w-lg">
      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold text-gray-700 mb-3">Copy link</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              readOnly
              className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-green-500 truncate"
            />
            <button
              onClick={copyLink}
              className={`px-5 py-2.5 rounded-lg font-semibold text-sm text-white transition-all duration-200 min-w-[80px] ${
                copied ? "bg-emerald-500" : "bg-[#186737] hover:bg-[#145c2e]"
              }`}
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
