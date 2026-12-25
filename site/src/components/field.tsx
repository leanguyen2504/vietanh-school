import type { FormState } from "@/lib/form";

type Props = { state: FormState; name: string; label: string; hint?: string; className?: string };

function Wrap({ state, name, label, hint, required, className = "", children }: Props & { required?: boolean; children: React.ReactNode }) {
  const err = state.fields?.[name];
  return (
    <div className={className}>
      <label htmlFor={`f-${name}`} className="label">{label}{required && <span className="text-red-700"> *</span>}</label>
      {children}
      {hint && <p id={`h-${name}`} className="mt-1 text-xs text-muted">{hint}</p>}
      {err && <p id={`e-${name}`} className="mt-1 text-sm text-red-700">{err}</p>}
    </div>
  );
}

const common = ({ state, name, hint }: Props) => {
  const err = state.fields?.[name];
  return {
    id: `f-${name}`, name, defaultValue: state.values?.[name] ?? "",
    "aria-invalid": err ? true : undefined,
    "aria-describedby": [hint && `h-${name}`, err && `e-${name}`].filter(Boolean).join(" ") || undefined,
    // Đưa con trỏ tới ô lỗi đầu tiên
    autoFocus: !!err && Object.keys(state.fields ?? {})[0] === name,
  };
};
const cls = (s: FormState, name: string) => `input ${s.fields?.[name] ? "border-red-700" : ""}`;

export function Field({ state, name, label, hint, className, ...rest }: Props & Omit<React.ComponentProps<"input">, "name" | "className">) {
  const p = { state, name, label, hint, className };
  return <Wrap {...p} required={rest.required}><input {...rest} {...common(p)} className={cls(state, name)} /></Wrap>;
}

export function TextArea({ state, name, label, hint, className, ...rest }: Props & Omit<React.ComponentProps<"textarea">, "name" | "className">) {
  const p = { state, name, label, hint, className };
  return <Wrap {...p}><textarea {...rest} {...common(p)} className={cls(state, name)} /></Wrap>;
}

export function Select({ state, name, label, hint, className, empty, options }: Props & { empty: string; options: { id: string; name: string }[] }) {
  const p = { state, name, label, hint, className };
  return (
    <Wrap {...p}>
      <select {...common(p)} className={cls(state, name)}>
        <option value="">{empty}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </Wrap>
  );
}

/** Thông số chung cho ô số điện thoại */
export const phoneProps = { type: "tel", inputMode: "tel", autoComplete: "tel", minLength: 9, maxLength: 20, required: true } as const;
