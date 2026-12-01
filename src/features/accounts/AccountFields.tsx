import { Switch, View } from "react-native";

import { Input, Select, Text } from "@/ui/primitives";
import { useTokens } from "@/ui/tokens";

import {
  ACCOUNT_CURRENCIES,
  ACCOUNT_TYPES,
  canAddDollarBalance,
  isCreditCard,
  type AccountDraft,
} from "./account-draft";

/**
 * Campos para dar de alta una cuenta. Lo usan "Nueva cuenta" y el onboarding, así
 * que quien empieza de cero tiene las mismas opciones (moneda, datos de tarjeta)
 * que quien agrega una cuenta después.
 */
export function AccountFields({
  draft,
  onChange,
}: {
  draft: AccountDraft;
  onChange: (patch: Partial<AccountDraft>) => void;
}) {
  const { spacing } = useTokens();
  const card = isCreditCard(draft);

  return (
    <View style={{ gap: spacing[4] }}>
      <Input
        label="Nombre"
        value={draft.name}
        onChangeText={(name) => onChange({ name })}
        placeholder="BAC Monetaria"
      />

      <Select
        label="Tipo"
        value={draft.type}
        options={ACCOUNT_TYPES}
        onChange={(type) => onChange({ type })}
      />

      <Select
        label="Moneda"
        value={draft.currency}
        options={ACCOUNT_CURRENCIES.map((c) => ({ value: c, label: c }))}
        // Un segundo saldo en dólares solo tiene sentido desde una cuenta en quetzales.
        onChange={(currency) =>
          onChange({ currency, ...(currency === "USD" ? { alsoInDollars: false } : {}) })
        }
      />

      <Input
        label={`Saldo actual (${draft.currency})`}
        value={draft.balance}
        onChangeText={(balance) => onChange({ balance })}
        keyboardType="decimal-pad"
        placeholder="0.00"
      />

      {card ? (
        <View style={{ gap: spacing[4] }}>
          <Input
            label="Límite de crédito (opcional)"
            value={draft.creditLimit}
            onChangeText={(creditLimit) => onChange({ creditLimit })}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <Input
            label="Día de corte (opcional)"
            value={draft.statementDay}
            onChangeText={(statementDay) => onChange({ statementDay })}
            keyboardType="number-pad"
            placeholder="1-31"
          />
          <Input
            label="Día de pago (opcional)"
            value={draft.paymentDueDay}
            onChangeText={(paymentDueDay) => onChange({ paymentDueDay })}
            keyboardType="number-pad"
            placeholder="1-31"
          />
          <Input
            label="Tasa de interés anual % (opcional)"
            value={draft.interestRate}
            onChangeText={(interestRate) => onChange({ interestRate })}
            keyboardType="decimal-pad"
            placeholder="0.0"
          />
          <View style={{ gap: spacing[1] }}>
            <Input
              label="Pago mínimo, % del saldo (opcional)"
              value={draft.minimumPaymentPercent}
              onChangeText={(minimumPaymentPercent) => onChange({ minimumPaymentPercent })}
              keyboardType="decimal-pad"
              placeholder="0.0"
            />
            <Text variant="caption" color="secondary">
              Si no sabés el porcentaje, dejalo vacío: solo no se calculará el pago mínimo. Lo
              podés completar después.
            </Text>
          </View>

          {canAddDollarBalance(draft) ? (
            <View style={{ gap: spacing[3] }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
              >
                <Text variant="body" style={{ flex: 1, paddingRight: spacing[3] }}>
                  También tiene saldo en dólares
                </Text>
                <Switch
                  value={draft.alsoInDollars}
                  onValueChange={(alsoInDollars) => onChange({ alsoInDollars })}
                />
              </View>
              {draft.alsoInDollars ? (
                <>
                  <Text variant="caption" color="secondary">
                    Se crea una cuenta aparte, “{draft.name.trim() || "Tarjeta"} USD”, porque el
                    banco cobra los dólares por separado. Comparte los días de corte y de pago.
                  </Text>
                  <Input
                    label="Saldo en dólares (USD)"
                    value={draft.usdBalance}
                    onChangeText={(usdBalance) => onChange({ usdBalance })}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />
                  <Input
                    label="Límite en dólares (opcional)"
                    value={draft.usdCreditLimit}
                    onChangeText={(usdCreditLimit) => onChange({ usdCreditLimit })}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
