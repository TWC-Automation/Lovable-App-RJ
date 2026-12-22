import { useState } from "react";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { PASSWORD_RULES } from "@/lib/passwordPolicy";

interface PasswordFieldProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  showRequirements?: boolean;
  className?: string;
}

export function PasswordField({
  value,
  onChange,
  placeholder = "Password",
  required,
  autoFocus,
  showRequirements = true,
  className = "",
}: PasswordFieldProps) {
  const [show, setShow] = useState(false);
  return (
    <div className={className}>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          required={required}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {showRequirements && value.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(value);
            return (
              <li
                key={rule.id}
                className={`flex items-center gap-1.5 ${ok ? "text-emerald-600" : "text-muted-foreground"}`}
              >
                {ok ? <Check size={12} /> : <X size={12} />}
                {rule.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
