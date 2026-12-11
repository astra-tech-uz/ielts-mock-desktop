import { useEffect, useState, type ComponentPropsWithRef, type FormEvent } from "react";
import { Button, Field, Input } from "@/shared/ui";
import { wrongPin } from "../model/protection";

const MIN_DIGITS = 6;

function PinInput(props: ComponentPropsWithRef<"input">) {
  return (
    <Input type="password" inputMode="numeric" autoComplete="off" maxLength={12} className="tracking-[0.3em]" {...props} />
  );
}

/** Asks for the administrator PIN. */
export function PinForm({ onRight }: { onRight: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pin.length < MIN_DIGITS || checking || wait) return;
    setChecking(true);
    const seconds = await wrongPin(pin);
    setChecking(false);
    if (seconds === null) return onRight();
    setPin("");
    setError("Wrong PIN.");
    setWait(seconds);
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="Administrator PIN" error={wait ? `Too many wrong PINs. Try again in ${wait} s.` : error || undefined}>
        <PinInput
          data-autofocus
          value={pin}
          disabled={wait > 0}
          aria-invalid={Boolean(error) || undefined}
          onChange={(event) => {
            setPin(event.target.value.replace(/\D/g, ""));
            setError("");
          }}
        />
      </Field>
      <Button type="submit" className="w-full" loading={checking} disabled={pin.length < MIN_DIGITS || wait > 0}>
        Unlock
      </Button>
    </form>
  );
}

/** Chooses a new administrator PIN. */
export function NewPinForm({ action, onPin }: { action: string; onPin: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const short = pin.length > 0 && pin.length < MIN_DIGITS;
  const mismatch = again.length >= pin.length && again.length > 0 && again !== pin;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pin.length < MIN_DIGITS || pin !== again || saving) return;
    setSaving(true);
    setError("");
    try {
      await onPin(pin);
    } catch (failure) {
      setError(String(failure));
    }
    setSaving(false);
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="New PIN" hint="6 to 12 digits. Keep it away from candidates." error={short ? "Use at least 6 digits." : undefined}>
        <PinInput data-autofocus value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} />
      </Field>
      <Field label="Repeat the PIN" error={mismatch ? "The PINs do not match." : error || undefined}>
        <PinInput value={again} onChange={(event) => setAgain(event.target.value.replace(/\D/g, ""))} />
      </Field>
      <Button type="submit" className="w-full" loading={saving} disabled={pin.length < MIN_DIGITS || pin !== again}>
        {action}
      </Button>
    </form>
  );
}
