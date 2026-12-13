"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";

interface TagSelectorProps {
  label: string;
  presetTags: string[];
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}

export function TagSelector({
  label,
  presetTags,
  selectedTags,
  onChange,
  placeholder = "Add custom tag..."
}: TagSelectorProps) {
  const [availableTags, setAvailableTags] = useState<string[]>(presetTags);
  const [customInput, setCustomInput] = useState("");

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onChange(selectedTags.filter((t) => t !== tag));
    } else {
      onChange([...selectedTags, tag]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;

    if (!availableTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setAvailableTags((prev) => [...prev, trimmed]);
    }

    if (!selectedTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...selectedTags, trimmed]);
    }

    setCustomInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCustom();
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-neutral-300">{label}</label>

      <div className="flex flex-wrap gap-1.5">
        {availableTags.map((tag) => {
          const isActive = selectedTags.includes(tag);
          const isCustom = !presetTags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                isActive
                  ? "bg-violet-600 text-white shadow-sm shadow-violet-600/30"
                  : "border border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200"
              }`}
            >
              <span>{tag}</span>
              {isCustom && isActive && <X className="h-3 w-3 opacity-80" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-600 outline-none focus:border-violet-500"
        />
        <button
          type="button"
          onClick={handleAddCustom}
          disabled={!customInput.trim()}
          aria-label={`Add custom ${label} tag`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-950 text-neutral-300 transition hover:border-violet-500 hover:text-white disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
