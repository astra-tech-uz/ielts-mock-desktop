import { useState, type FormEvent } from "react";
import { getErrorMessage, isApiError } from "@/shared/api";
import { Button, Field, Input, Modal } from "@/shared/ui";
import { useChangePassword } from "../model/use-auth";

const FORM_ID = "change-password";

/** A signed-in user replaces their own password. Mounted only while open. */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const tooShort = next.length > 0 && next.length < 8;
  const reused = next.length >= 8 && next === current;
  const mismatch = confirm.length > 0 && confirm !== next;
  const valid = current !== "" && next.length >= 8 && !reused && confirm === next;

  const failure = !change.error
    ? ""
    : isApiError(change.error) && change.error.httpStatus === 429
      ? "Too many attempts. Wait a few minutes and try again."
      : getErrorMessage(change.error);
  const wrongCurrent = failure === "Current password is incorrect";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || change.isPending) return;
    change.mutate({ currentPassword: current, newPassword: next }, { onSuccess: onClose });
  };

  return (
    <Modal
      open
      onClose={change.isPending ? () => {} : onClose}
      title="Change password"
      description="Your other devices will be signed out."
      size="sm"
      closeIcon
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={!valid} loading={change.isPending}>
            Change password
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className="space-y-4 py-1">
        {failure && !wrongCurrent && (
          <p role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3 text-[13.5px] text-adm-fail">
            {failure}
          </p>
        )}
        <Field label="Current password" error={wrongCurrent ? `${failure}.` : undefined}>
          <Input
            type="password"
            autoComplete="current-password"
            data-autofocus
            value={current}
            aria-invalid={wrongCurrent || undefined}
            onChange={(e) => {
              setCurrent(e.target.value);
              change.reset();
            }}
          />
        </Field>
        <Field
          label="New password"
          error={
            tooShort
              ? "Password must be at least 8 characters."
              : reused
                ? "Choose a password different from the current one."
                : undefined
          }
        >
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={next}
            aria-invalid={tooShort || reused || undefined}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Confirm new password" error={mismatch ? "Passwords do not match." : undefined}>
          <Input
            type="password"
            autoComplete="new-password"
            value={confirm}
            aria-invalid={mismatch || undefined}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
}
