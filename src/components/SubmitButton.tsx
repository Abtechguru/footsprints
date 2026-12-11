"use client";

import { useFormStatus } from "react-dom";

interface SubmitButtonProps {
  defaultText: string;
  loadingText: string;
  className?: string;
  isLoading?: boolean;
  disabled?: boolean;
}

export default function SubmitButton({
  defaultText,
  loadingText,
  className,
  isLoading,
  disabled,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const activeLoading = Boolean(isLoading || pending);
  const isDisabled = Boolean(disabled || activeLoading);

  return (
    <button
      type="submit"
      disabled={isDisabled}
      className={`${className || ""} ${
        isDisabled ? "opacity-75 cursor-not-allowed" : ""
      } transition-all duration-200 flex items-center justify-center`}
    >
      {activeLoading ? (
        <>
          <svg
            className="animate-spin -ml-1 mr-3 h-5 w-5 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          {loadingText}
        </>
      ) : (
        defaultText
      )}
    </button>
  );
}
