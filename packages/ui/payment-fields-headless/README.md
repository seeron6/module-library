# @module-library/payment-fields-headless

Headless multi-step payment form hook for Stripe Elements. Zero styles, full control — wire it to any design system.

## Features

- 3-step flow: **Cart Review → Payment Details → Confirmation**
- Full Stripe Elements integration (CardElement)
- Per-step validation state
- Loading / error / success states surfaced to the caller
- Works with any CSS framework (Tailwind, CSS Modules, etc.)

## Install

```bash
npm install @module-library/payment-fields-headless @stripe/stripe-js @stripe/react-stripe-js
```

## Quick Start

```tsx
import { usePaymentFlow } from "@module-library/payment-fields-headless";
import { CardElement } from "@stripe/react-stripe-js";

function CheckoutForm({ clientSecret }: { clientSecret: string }) {
  const {
    step,
    totalSteps,
    isLoading,
    error,
    isComplete,
    canProceed,
    formValues,
    setField,
    nextStep,
    prevStep,
    submitPayment,
  } = usePaymentFlow({ clientSecret, currency: "usd" });

  if (isComplete) return <div>Payment successful!</div>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); submitPayment(); }}>
      {step === 0 && (
        <div>
          <h2>Review your order</h2>
          {/* render cart items */}
          <button onClick={nextStep}>Continue</button>
        </div>
      )}

      {step === 1 && (
        <div>
          <input
            placeholder="Email"
            value={formValues.email}
            onChange={(e) => setField("email", e.target.value)}
          />
          <CardElement />
          {error && <p className="text-red-500">{error}</p>}
          <button type="submit" disabled={isLoading || !canProceed}>
            {isLoading ? "Processing…" : "Pay now"}
          </button>
        </div>
      )}
    </form>
  );
}
```

Wrap your app with `<Elements stripe={stripePromise}>` as usual.

## Hook API

```ts
usePaymentFlow(options: PaymentFlowOptions): PaymentFlowState
```

### Options

| Prop | Type | Required |
|---|---|---|
| `clientSecret` | `string` | ✓ |
| `currency` | `string` | — (`"usd"`) |
| `onSuccess` | `(paymentIntent) => void` | — |
| `onError` | `(error: string) => void` | — |

### Returned State

| Field | Type | Description |
|---|---|---|
| `step` | `number` | 0-indexed current step |
| `totalSteps` | `number` | Always `3` |
| `isLoading` | `boolean` | Stripe confirmCardPayment in-flight |
| `error` | `string \| null` | Last error message |
| `isComplete` | `boolean` | Payment succeeded |
| `canProceed` | `boolean` | Current step validation passes |
| `formValues` | `FormValues` | Controlled field bag |
| `setField` | `(k, v) => void` | Update a field |
| `nextStep` | `() => void` | Advance (validates first) |
| `prevStep` | `() => void` | Go back |
| `submitPayment` | `() => Promise<void>` | Confirm with Stripe |
