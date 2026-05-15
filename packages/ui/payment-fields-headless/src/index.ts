import { useState, useCallback } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import type { PaymentIntent } from "@stripe/stripe-js";

export interface PaymentFlowOptions {
  clientSecret: string;
  currency?: string;
  onSuccess?: (paymentIntent: PaymentIntent) => void;
  onError?: (message: string) => void;
}

export interface FormValues {
  email: string;
  name: string;
  [key: string]: string;
}

export interface PaymentFlowState {
  step: number;
  totalSteps: number;
  isLoading: boolean;
  error: string | null;
  isComplete: boolean;
  canProceed: boolean;
  formValues: FormValues;
  setField: (key: keyof FormValues, value: string) => void;
  nextStep: () => void;
  prevStep: () => void;
  submitPayment: () => Promise<void>;
}

const TOTAL_STEPS = 3;

function validateStep(step: number, values: FormValues): boolean {
  if (step === 0) return true;
  if (step === 1) return values.email.includes("@") && values.name.trim().length > 0;
  return true;
}

export function usePaymentFlow({
  clientSecret,
  onSuccess,
  onError,
}: PaymentFlowOptions): PaymentFlowState {
  const stripe = useStripe();
  const elements = useElements();

  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [formValues, setFormValues] = useState<FormValues>({ email: "", name: "" });

  const setField = useCallback((key: keyof FormValues, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const nextStep = useCallback(() => {
    if (!validateStep(step, formValues)) return;
    setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  }, [step, formValues]);

  const prevStep = useCallback(() => {
    setStep((s) => Math.max(s - 1, 0));
  }, []);

  const submitPayment = useCallback(async () => {
    if (!stripe || !elements) return;
    const card = elements.getElement(CardElement);
    if (!card) return;

    setIsLoading(true);
    setError(null);

    const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(
      clientSecret,
      {
        payment_method: {
          card,
          billing_details: { name: formValues.name, email: formValues.email },
        },
      }
    );

    setIsLoading(false);

    if (stripeError) {
      const msg = stripeError.message ?? "Payment failed";
      setError(msg);
      onError?.(msg);
      return;
    }

    if (paymentIntent?.status === "succeeded") {
      setIsComplete(true);
      setStep(2);
      onSuccess?.(paymentIntent);
    }
  }, [stripe, elements, clientSecret, formValues, onSuccess, onError]);

  return {
    step,
    totalSteps: TOTAL_STEPS,
    isLoading,
    error,
    isComplete,
    canProceed: validateStep(step, formValues),
    formValues,
    setField,
    nextStep,
    prevStep,
    submitPayment,
  };
}
