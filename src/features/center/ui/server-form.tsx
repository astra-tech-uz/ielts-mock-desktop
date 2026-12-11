import { useState, type FormEvent } from "react";
import { saveServer } from "@/shared/config";
import { Button, Field, Input } from "@/shared/ui";
import { findServer } from "../model/server";

/** Asks for the center's server address, checks it, and restarts the app on it. */
export function ServerForm({ current = "" }: { current?: string }) {
  const [address, setAddress] = useState(current);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!address.trim() || checking) return;
    setChecking(true);
    setError("");
    const server = await findServer(address);
    if (server) {
      saveServer(server);
      window.location.assign("/");
      return;
    }
    setChecking(false);
    setError("No Mockito server answers at this address. Check the spelling and your internet connection.");
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Field label="Server address" error={error || undefined}>
        <Input
          data-autofocus
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder="exam.yourcenter.uz"
          value={address}
          aria-invalid={Boolean(error) || undefined}
          onChange={(event) => {
            setAddress(event.target.value);
            setError("");
          }}
        />
      </Field>
      <Button type="submit" className="w-full" loading={checking} disabled={!address.trim()}>
        {checking ? "Checking" : "Connect"}
      </Button>
    </form>
  );
}
