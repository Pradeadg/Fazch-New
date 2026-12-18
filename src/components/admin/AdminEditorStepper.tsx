import React from 'react';
import { Check } from 'lucide-react';

export interface EditorStepItem {
  id: string;
  label: string;
}

interface AdminEditorStepperProps {
  steps: EditorStepItem[];
  currentStep: number;
  maxSelectableStep?: number;
  onSelectStep: (index: number) => void;
  ariaLabel?: string;
}

/**
 * Shared local step indicator for focused multi-step content editors.
 * Keeps step navigation inside the editor and preserves >= 44px touch targets.
 */
export function AdminEditorStepper({
  steps,
  currentStep,
  maxSelectableStep = steps.length - 1,
  onSelectStep,
  ariaLabel = 'Tahapan editor',
}: AdminEditorStepperProps) {
  return (
    <nav aria-label={ariaLabel} className="rounded-2xl border border-[#E1E1E1] bg-white p-3 sm:px-4 sm:py-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-semibold text-[#707070] tabular-nums">
          Tahap {currentStep + 1} dari {steps.length}
        </p>
        <ol className="flex flex-wrap items-center gap-2">
          {steps.map((step, index) => {
            const active = index === currentStep;
            const completed = index < currentStep;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  disabled={index > maxSelectableStep}
                  onClick={() => onSelectStep(index)}
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] ${
                    active
                      ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#FAFAFA]'
                      : completed
                        ? 'border-[#1F1F1F] bg-[#F5F5F5] text-[#1F1F1F] hover:bg-[#EEEEEE]'
                        : 'border-[#E1E1E1] bg-white text-[#4B4B4B] hover:border-[#1F1F1F]'
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                      active
                        ? 'bg-white text-[#1F1F1F]'
                        : completed
                          ? 'bg-[#1F1F1F] text-[#FAFAFA]'
                          : 'bg-[#EEEEEE] text-[#403F3F]'
                    }`}
                  >
                    {completed ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span>{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
