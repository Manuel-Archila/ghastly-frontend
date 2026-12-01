import { useEffect, useState } from "react";
import { Stack, useRouter } from "expo-router";

import { createGoal } from "@/data/api/commitments";
import { errorMessageFor } from "@/data/api/error-messages";
import { listAccounts, type Account } from "@/data/repositories/accounts";
import { parseCentsFromInput } from "@/domain/money";
import { FormScreen, Input, Select, Text } from "@/ui/primitives";
import { accountLabel } from "@/features/accounts/account-label";

/** Valor de "Ninguna" en el dropdown (`Select` solo maneja strings). */
const NO_ACCOUNT = "__none__";

export default function NewGoalScreen() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listAccounts().then(setAccounts);
  }, []);

  async function onSave() {
    const targetAmountCents = parseCentsFromInput(target);
    if (!name.trim() || targetAmountCents === null) return;
    setBusy(true);
    setError(null);
    try {
      await createGoal({
        name: name.trim(),
        targetAmountCents,
        targetDate: null,
        linkedAccountId: linkedId,
      });
      router.back();
    } catch (e) {
      setError(errorMessageFor(e, "No se pudo crear."));
      setBusy(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: "Nueva meta" }} />
      <FormScreen error={error} submitLabel="Guardar" onSubmit={onSave} busy={busy}>
        <Input label="Nombre" value={name} onChangeText={setName} placeholder="Fondo de emergencia" />
        <Input label="Objetivo" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />

        <Select
          label="Cuenta enlazada (opcional)"
          value={linkedId ?? NO_ACCOUNT}
          options={[
            { value: NO_ACCOUNT, label: "Ninguna" },
            ...accounts.map((a) => ({ value: a.id, label: accountLabel(a) })),
          ]}
          onChange={(v) => setLinkedId(v === NO_ACCOUNT ? null : v)}
        />
        <Text variant="caption" color="secondary">
          Con una cuenta enlazada, los aportes serán transferencias reales.
        </Text>
      </FormScreen>
    </>
  );
}
