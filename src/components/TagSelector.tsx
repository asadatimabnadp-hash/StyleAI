"use client";

import React, { useState } from "react";
import { Plus, X, ChevronDown, ChevronUp } from "lucide-react";

export interface TagGroup {
  group: string;
  tags: string[];
}

interface TagSelectorProps {
  label: string;
  quickTags: string[];
  tagGroups: TagGroup[];
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}

export function TagSelector({
  label,
  quickTags,
  tagGroups,
  selectedTags,
  onChange,
  placeholder = "Add custom tag..."
}: TagSelectorProps) {
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState("");
  const [expanded, setExpanded] = useState(false);

  const allKnownTags = new Set([
    ...quickTags,
    ...tagGroups.flatMap((g) => g.tags)
  ]);

  // Show quick tags + any selected tags from expanded groups + custom tags
  const visibleInlineTags = Array.from(
    new Set([
      ...quickTags,
      ...selectedTags.filter((t) => !quickTags.includes(t)),
      ...customTags
    ])
  );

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

    const alreadyKnown = Array.from(allKnownTags).find(
      (t) => t.toLowerCase() === trimmed.toLowerCase()
    );

    if (!alreadyKnown && !customTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setCustomTags((prev) => [...prev, trimmed]);
    }

    const tagToSelect = alreadyKnown ?? trimmed;
    if (!selectedTags.some((t) => t.toLowerCase() === tagToSelect.toLowerCase())) {
      onChange([...selectedTags, tagToSelect]);
    }

    setCustomInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCustom();
    }
  };

  const totalExtraCount = tagGroups.reduce((sum, g) => sum + g.tags.length, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-neutral-300">{label}</label>
        <span className="text-[10px] text-neutral-500">
          {selectedTags.length} selected
        </span>
      </div>

      {/* Inline Quick Tags + More (...) Button — single scrollable row */}
      <div className="model-carousel-scroll flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1.5">
        {visibleInlineTags.map((tag) => {
          const isActive = selectedTags.includes(tag);
          const isCustom = !allKnownTags.has(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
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

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          title={expanded ? "Hide grouped tags" : `Browse ${totalExtraCount}+ grouped tags`}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
            expanded
              ? "border border-violet-500/60 bg-violet-500/15 text-violet-200"
              : "border border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-violet-500 hover:text-white"
          }`}
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Less</span>
            </>
          ) : (
            <>
              <span>More</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Expanded Grouped Tag Drawer */}
      {expanded && (
        <div className="space-y-3 rounded-xl border border-neutral-800 bg-neutral-950/90 p-3">
          {tagGroups.map((section) => (
            <div key={section.group} className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                {section.group}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {section.tags.map((tag) => {
                  const isActive = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                        isActive
                          ? "bg-violet-600 text-white"
                          : "border border-neutral-800 bg-neutral-900/70 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Custom Tag Input */}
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
