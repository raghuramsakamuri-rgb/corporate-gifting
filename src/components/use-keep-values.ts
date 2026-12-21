"use client";
import { useActionState } from "react";

type Base = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

/**
 * useActionState for forms that should keep what the person typed when the
 * server rejects it. React resets a form after its action; we remember the
 * submitted values and bump `formKey` so the form remounts showing them.
 */
type Kept = { __values?: Record<string, string>; __lists?: Record<string, string[]>; __attempt?: number };

export function useKeepValues<S extends Base>(fn: (prev: S, form: FormData) => Promise<S>, initial: S) {
  const [state, action, pending] = useActionState<S & Kept, FormData>(
    async (prev, form) => {
      const res = await fn(prev, form);
      if (res.ok) return res as Awaited<S & Kept>;
      const values: Record<string, string> = {};
      const lists: Record<string, string[]> = {};
      form.forEach((v, k) => {
        if (typeof v !== "string" || k.startsWith("$")) return;
        if (!(k in values)) values[k] = v;
        (lists[k] ??= []).push(v);
      });
      return { ...res, __values: values, __lists: lists, __attempt: (prev.__attempt ?? 0) + 1 };
    },
    initial as Awaited<S & Kept>,
  );
  return { state: state as S, action, pending, typed: state.__values, typedLists: state.__lists, formKey: state.__attempt ?? 0 };
}
