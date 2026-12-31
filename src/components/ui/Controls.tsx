"use client";
import React from "react";

export function NumericField({
  id,
  label,
  hint,
  value,
  onChange,
  suffix,
  min = 0,
  max,
  step = 1,
  type = "number",
  placeholder,
  maxLength,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string | number;
  onChange: (val: string) => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  type?: "number" | "text";
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <label className="ctrl" htmlFor={id}>
      <span className="ctrl-head">
        <span className="ctrl-label">{label}</span>
        {hint && <span className="ctrl-value">{hint}</span>}
      </span>
      <span className="ctrl-body">
        <span className="input-box">
          <input
            id={id}
            type={type}
            inputMode={type === "number" ? "decimal" : undefined}
            min={type === "number" ? min : undefined}
            max={type === "number" ? max : undefined}
            step={type === "number" ? step : undefined}
            placeholder={placeholder}
            maxLength={maxLength}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          {suffix && <span className="input-suffix">{suffix}</span>}
        </span>
      </span>
    </label>
  );
}

export function RangeField({
  id,
  label,
  display,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <label className="ctrl" htmlFor={id}>
      <span className="ctrl-head">
        <span className="ctrl-label">{label}</span>
        <span className="ctrl-value">{display}</span>
      </span>
      <span className="ctrl-body">
        <input
          id={id}
          type="range"
          className="slider"
          min={min}
          max={max}
          step={step}
          value={value}
          style={{ "--pct": `${pct}%` } as React.CSSProperties}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </span>
    </label>
  );
}

export function SegmentedField<T extends string | number>({
  label,
  hint,
  options,
  value,
  onChange,
  compact = false,
}: {
  label?: string;
  hint?: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  compact?: boolean;
}) {
  return (
    <div className="ctrl">
      {(label || hint) && (
        <div className="ctrl-head" style={{ marginBottom: 10 }}>
          <span className="ctrl-label">{label}</span>
          {hint && <span className="ctrl-value">{hint}</span>}
        </div>
      )}
      <div className={`seg ${compact ? "seg-compact" : ""}`} role="group" aria-label={label}>
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            className={`seg-btn ${value === opt.value ? "active" : ""}`}
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
